// The extension icon's badge (openspec add-unread-badge, « Bulle de l'icône »): how many players' messages a device
// hasn't seen in its room while its panel is closed, how many of them mention its account, and whether the room is in
// a game (the « Hors jeux » setting). Asked by the service worker about once a minute, so it stays cheap: limited per IP
// and per account, the answer cached a few seconds, the room found by its key (unique), then one query on the room's
// index of at most UNREAD_CAP rows, counted by the shared rule. It never creates an account, never touches « last
// seen », never returns a message; a room the account isn't a member of counts 0 (nothing told about it).
import { Inject, Injectable } from '@nestjs/common';
import { and, desc, eq, gt, inArray, isNotNull, ne, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { canonicalCode, CODE_MIN_LEN } from '@slopesque/engines';
import { COUNTED_KINDS, LIMITS, UNREAD_CAP, unreadTally, type UnreadAnswer, type UnreadQuery } from '@slopesque/shared';
import { AccountsService } from '../accounts/accounts.service.js';
import { CacheService } from '../cache/cache.service.js';
import { ENV, type Env } from '../config/config.module.js';
import { DB, type Db } from '../db/db.module.js';
import { accounts, messages, roomMembers, rooms } from '../db/schema.js';
import { UserError } from '../errors.js';

const CACHE_MS = 20_000; // the same question again within 20 s (two browsers, a retry): the same answer
const NOTHING: UnreadAnswer = { count: 0, mentions: 0, inGame: false };
/** The message a reply answers (its author: a reply to `me` is a mention of `me`). */
const quoted = alias(messages, 'quoted');

@Injectable()
export class UnreadService {
  constructor(
    @Inject(ENV) private readonly env: Env,
    @Inject(DB) private readonly db: Db,
    private readonly accounts: AccountsService,
    private readonly cache: CacheService,
  ) {}

  async count({ code, room, since }: UnreadQuery, ip: string): Promise<UnreadAnswer> {
    const { unread, unreadIp, codeAttempts } = LIMITS;
    if (!(await this.cache.allow(`unread-ip:${ip}`, unreadIp.count, unreadIp.perMs)))
      throw new UserError('Trop de demandes : attends une minute.');
    const me = await this.account(code);
    if (!me) {
      // an unknown code counts as a wrong try, like at the connection: this route tells no more about codes
      if (!(await this.cache.allow(`code:${ip}`, this.env.CODE_ATTEMPTS_PER_MINUTE, codeAttempts.perMs)))
        throw new UserError("Trop d'essais : attends une minute.");
      throw new UserError('Code inconnu.');
    }
    if (!(await this.cache.allow(`unread:${me}`, unread.count, unread.perMs)))
      throw new UserError('Trop de demandes : attends une minute.');
    // per account (its mentions are its own), room and mark; not the `unread:` of the count alone, cached before
    const key = `unread-badge:${me}:${room}:${since}`,
      cached = await this.cache.get<UnreadAnswer>(key);
    if (cached !== null) return cached;
    const n = await this.unread(me, room, since);
    await this.cache.set(key, n, CACHE_MS);
    return n;
  }

  /** The account of a code, never made here (an unknown code is not an account). */
  private async account(code: string) {
    if (canonicalCode(code).length < CODE_MIN_LEN) return null;
    const a = await this.db.query.accounts.findFirst({
      where: eq(accounts.codeHmac, this.accounts.hmac(code)),
      columns: { id: true },
    });
    return a?.id ?? null;
  }

  /** The players' messages after `since` in the room `key`, if `me` is one of its members, and those of them that
   *  mention `me` (up to UNREAD_CAP of each); the room in a game when its activity is not the Chat. The query narrows by
   *  the rule's own kinds and author (messages_room: room, id), and takes the messages that mention `me` first: the
   *  first UNREAD_CAP rows hold every mention up to the cap, and still UNREAD_CAP rows when there are as many messages
   *  (« 9+ »). The shared rule counts what it found, each row's current `data` read by its one predicate of a mention
   *  (mentionsMe, with the quoted message's author for a reply): the SQL order is only a hint for which rows come
   *  first. */
  private async unread(me: string, key: string, since: number): Promise<UnreadAnswer> {
    const [room] = await this.db
      .select({ id: rooms.id, activity: sql<string | null>`${rooms.rules} -> 'activity' ->> 'activity'` })
      .from(rooms)
      .innerJoin(roomMembers, and(eq(roomMembers.roomId, rooms.id), eq(roomMembers.accountId, me)))
      .where(eq(rooms.key, key))
      .limit(1);
    if (!room) return NOTHING;
    // the rows that mention `me` first (a hint for the cap), the forms mentionsMe reads (add-mentions, decision 7):
    // `me` in data.mentions, an « @everyone », an « @activity » whose frozen data.participants hold `me`, a reply to
    // one of `me`'s messages (its author read from the quoted row, in the same room)
    const has = (x: unknown) => sql`${messages.data} -> 'mentions' @> ${JSON.stringify([x])}::jsonb`;
    const mentioned = sql<boolean>`coalesce(${has({ id: me })} or ${has({ special: 'everyone' })} or (${has({
      special: 'activity',
    })} and ${messages.data} -> 'participants' @> ${JSON.stringify([me])}::jsonb) or ${quoted.authorId} = ${me}, false)`;
    const rows = await this.db
      .select({
        id: messages.id,
        from: messages.authorId,
        kind: messages.kind,
        data: messages.data,
        quotedFrom: quoted.authorId,
      })
      .from(messages)
      .leftJoin(quoted, and(eq(quoted.id, messages.replyTo), eq(quoted.roomId, messages.roomId)))
      .where(
        and(
          eq(messages.roomId, room.id),
          gt(messages.id, since),
          inArray(messages.kind, [...COUNTED_KINDS]),
          isNotNull(messages.authorId),
          ne(messages.authorId, me),
        ),
      )
      .orderBy(desc(mentioned), messages.id)
      .limit(UNREAD_CAP);
    const read = rows.map(({ quotedFrom, ...m }) => ({ ...m, reply: { from: quotedFrom } }));
    const { count, mentions } = unreadTally(read, me, since);
    return { count, mentions, inGame: (room.activity ?? 'chat') !== 'chat' };
  }
}
