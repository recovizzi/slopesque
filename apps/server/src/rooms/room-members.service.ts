// The players of a room (openspec: game-session, realtime-sync): their rows in Postgres (made on the first join, with
// a hue no other member has), as everyone sees them (presence from the room in memory, photo, scores, credit), and
// who joined the round (« Participer », or seated at a card table).
import { Inject, Injectable, Logger } from '@nestjs/common';
import { and, eq, inArray, sql } from 'drizzle-orm';
import { defaultHue } from '@slopesque/engines';
import { PRESENCE, activeIds, type MemberView } from '@slopesque/shared';
import type { Account } from '../accounts/accounts.service.js';
import { DB, type Db } from '../db/db.module.js';
import { accounts, media, roomMembers } from '../db/schema.js';
import { MediaService } from '../media/media.service.js';
import { RoomEvents } from './room-events.js';
import type { RoomRt } from './room-rt.js';

@Injectable()
export class RoomMembers {
  private readonly log = new Logger('RoomMembers');

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly media: MediaService,
    private readonly events: RoomEvents,
  ) {}

  /** Every member of the room (or only `only`), in the order they joined: the absent ones too. */
  async list(rt: RoomRt, only?: string): Promise<MemberView[]> {
    const inRoom = eq(roomMembers.roomId, rt.room.id);
    const rows = await this.db
      .select({ m: roomMembers, a: accounts })
      .from(roomMembers)
      .innerJoin(accounts, eq(accounts.id, roomMembers.accountId))
      .where(only ? and(inRoom, eq(roomMembers.accountId, only)) : inRoom)
      .orderBy(roomMembers.joinedAt);
    const photoIds = rows.map(r => r.m.photoId).filter((x): x is string => !!x);
    const found = photoIds.length
      ? await this.db.select({ id: media.id }).from(media).where(inArray(media.id, photoIds))
      : [];
    const known = new Set(found.map(x => x.id));
    return rows.map(({ m, a }) => {
      const live = rt.members.get(a.id),
        here = !!live && (live.sockets.size > 0 || live.grace !== null);
      const awaySince = here ? null : (live?.awaySince ?? m.lastSeenAt.getTime());
      const presence = here ? 'here' : Date.now() - awaySince! >= PRESENCE.goneMs ? 'gone' : 'away';
      const photo = m.photoId && known.has(m.photoId) ? this.media.url(m.photoId) : null;
      return {
        id: a.id,
        name: a.name,
        hue: m.hue,
        photo,
        presence,
        awaySince,
        playing: m.playing,
        scores: m.scores,
        credit: m.credit,
        joinedAt: m.joinedAt.getTime(),
      };
    });
  }

  /** The members still around now: connected, or last seen less than a week ago (`isActive`, shared with the
   *  panel). The voters a chat poll expects. */
  async active(rt: RoomRt) {
    return activeIds(await this.list(rt), Date.now());
  }

  /** A player's current name in the room (« ? » when he is no longer in it). */
  async nameOf(rt: RoomRt, id: string) {
    return (await this.list(rt, id))[0]?.name ?? '?';
  }

  /** A member as everyone sees him now (« member » event). */
  async emit(rt: RoomRt, id: string) {
    const [member] = await this.list(rt, id);
    if (member) this.events.emit(rt, { type: 'member', member });
  }

  /** The player's row in the room, made on his first join (his own hue, or one no other member has): whether he
   *  already had one. */
  async enroll(roomId: string, account: Account) {
    const inRoom = eq(roomMembers.roomId, roomId);
    const existing = await this.db.query.roomMembers.findFirst({
      where: and(inRoom, eq(roomMembers.accountId, account.id)),
    });
    if (existing) return true;
    const taken = (await this.db.select({ hue: roomMembers.hue }).from(roomMembers).where(inRoom)).map(x => x.hue);
    const hue = account.hue ?? defaultHue(taken);
    await this.db.insert(roomMembers).values({ roomId, accountId: account.id, hue }).onConflictDoNothing();
    return false;
  }

  /** The player was last seen in the room at `at` (when his last connection left): what an absence is counted from
   *  after a restart. A failed write is logged, never thrown (the room goes on). */
  async seen(roomId: string, accountId: string, at = new Date()) {
    try {
      await this.db
        .update(roomMembers)
        .set({ lastSeenAt: at })
        .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.accountId, accountId)));
    } catch (e) {
      this.log.warn(
        `last seen of ${accountId} in ${roomId} not written: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  }

  /** The player's own colour, in every room he is a member of. */
  async setHue(accountId: string, hue: number) {
    await this.db.update(roomMembers).set({ hue }).where(eq(roomMembers.accountId, accountId));
  }

  /** The players who joined (« Participer », or seated at a card table). */
  async playing(rt: RoomRt) {
    const rows = await this.db
      .select({ id: roomMembers.accountId })
      .from(roomMembers)
      .where(and(eq(roomMembers.roomId, rt.room.id), eq(roomMembers.playing, true)));
    return new Set(rows.map(r => r.id));
  }

  async setPlaying(rt: RoomRt, user: string, playing: boolean) {
    await this.db
      .update(roomMembers)
      .set({ playing })
      .where(and(eq(roomMembers.roomId, rt.room.id), eq(roomMembers.accountId, user)));
    await this.emit(rt, user);
  }

  /** Nobody a player any more (an activity change: each one takes part again); each one who was, shown so. */
  async clearPlaying(rt: RoomRt) {
    const rows = await this.db
      .update(roomMembers)
      .set({ playing: false })
      .where(and(eq(roomMembers.roomId, rt.room.id), eq(roomMembers.playing, true)))
      .returning({ id: roomMembers.accountId });
    for (const r of rows) await this.emit(rt, r.id);
  }

  /** Points added to a player's ranking of one game (its scoreKey). */
  async addScore(roomId: string, user: string, game: string, pts: number) {
    const total = sql`to_jsonb(coalesce((${roomMembers.scores}->>${game})::int, 0) + ${pts}::int)`;
    await this.db
      .update(roomMembers)
      .set({ scores: sql`jsonb_set(${roomMembers.scores}, ${`{${game}}`}::text[], ${total})` })
      .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.accountId, user)));
  }

  /** One game's ranking put back to zero for every member of the room (the other games' kept). */
  async clearScores(roomId: string, game: string) {
    await this.db
      .update(roomMembers)
      .set({ scores: sql`${roomMembers.scores} - ${game}::text` })
      .where(eq(roomMembers.roomId, roomId));
  }

  /** Credit added to a member: false when he is no longer in the room. */
  async addCredit(roomId: string, user: string, delta: number) {
    const rows = await this.db
      .update(roomMembers)
      .set({ credit: sql`${roomMembers.credit} + ${delta}` })
      .where(and(eq(roomMembers.roomId, roomId), eq(roomMembers.accountId, user)))
      .returning();
    return rows.length > 0;
  }

  /** The member's photo (null: none); the one he had before, to delete. */
  async swapPhoto(roomId: string, user: string, photoId: string | null) {
    const mine = and(eq(roomMembers.roomId, roomId), eq(roomMembers.accountId, user));
    const [before] = await this.db.select({ p: roomMembers.photoId }).from(roomMembers).where(mine);
    await this.db.update(roomMembers).set({ photoId }).where(mine);
    return before?.p ?? null;
  }
}
