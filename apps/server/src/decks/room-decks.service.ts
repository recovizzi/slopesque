// The creations a room may show (openspec: add-decks-app, « Apparence des cartes »): those of its current members —
// a member who still has the room in his list (accounts.rooms), connected or not; one who took it off his list (or
// whose account is gone) has left it —, a trump set from its first picture, every back, every set of robots' names. The host's lists ask for them
// (deck:list-room); the table reads its choice again at each deal (resolve).
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { BotNames } from '@slopesque/engines';
import type { DeckKind, RoomDeckView } from '@slopesque/shared';
import { DB, type Db } from '../db/db.module.js';
import { Listeners } from '../listeners.js';
import { accounts, cardDesigns, roomMembers } from '../db/schema.js';
import { MediaService } from '../media/media.service.js';
import { DecksService } from './decks.service.js';
import { tableOf, type DesignRow, type PictureRow } from './pictures.js';

const DECK_KINDS: readonly DeckKind[] = ['trumps', 'back', 'bots'];

/** A creation a table can show: a set of robots' names with its 10 names, another with a picture at least. */
const shown = (v: RoomDeckView) =>
  v.kind === 'bots' ? !!v.names && BotNames.valid(v.names) : Object.keys(v.cards).length > 0;

/** A room, as this service needs it: its row's id and its key (the players' lists hold its key). */
export interface RoomRef {
  id: string;
  key: string;
}

@Injectable()
export class RoomDecks {
  /** What runs when a player takes rooms off his list (their keys): their tables leave his creations. */
  private readonly leftListeners = new Listeners<[account: string, keys: string[]]>('player left');

  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly decks: DecksService,
    private readonly media: MediaService,
  ) {}

  onLeft(f: (account: string, keys: string[]) => Promise<void>) {
    this.leftListeners.add(f);
  }
  /** A player's rooms taken off his list (account:set-rooms): he has left them. */
  async left(account: string, keys: string[]) {
    if (keys.length) await this.leftListeners.call(account, keys);
  }

  /** The room's current members, in the order they joined. */
  async members(room: RoomRef) {
    const rows = await this.db
      .select({ id: roomMembers.accountId })
      .from(roomMembers)
      .innerJoin(accounts, eq(accounts.id, roomMembers.accountId))
      .where(
        and(eq(roomMembers.roomId, room.id), sql`${accounts.rooms} @> ${JSON.stringify([{ key: room.key }])}::jsonb`),
      )
      .orderBy(asc(roomMembers.joinedAt));
    return rows.map(r => r.id);
  }

  /** What the host may choose: the current members' creations (a trump set with a picture at least), by member, the
   *  newest first. */
  async forRoom(room: RoomRef): Promise<RoomDeckView[]> {
    const members = await this.members(room);
    if (!members.length) return [];
    const rows = await this.db
      .select()
      .from(cardDesigns)
      .where(inArray(cardDesigns.ownerId, members))
      .orderBy(desc(cardDesigns.createdAt));
    const pictures = await this.decks.pictures(rows.map(r => r.id));
    return rows
      .sort((a, b) => members.indexOf(a.ownerId) - members.indexOf(b.ownerId))
      .map(r => this.view(r, pictures.get(r.id) ?? []))
      .filter(shown);
  }

  /** The room's choice as the table shows it: null (Classique) when it is no longer there, no longer of its kind, its
   *  creator no longer a member, or without any picture (a set of names: without its 10 names). */
  async resolve(room: RoomRef, kind: DeckKind, id: string | null): Promise<RoomDeckView | null> {
    return (await this.resolveAll(room, { trumps: null, back: null, bots: null, [kind]: id }))[kind];
  }

  /** The room's choice of each kind (resolve), in one read of the creations, the members and the pictures. */
  async resolveAll(room: RoomRef, choice: Record<DeckKind, string | null>) {
    const out: Record<DeckKind, RoomDeckView | null> = { trumps: null, back: null, bots: null };
    const ids = Object.values(choice).flatMap(id => (id ? [id] : []));
    if (!ids.length) return out;
    const rows = await this.db.select().from(cardDesigns).where(inArray(cardDesigns.id, ids));
    const fits = (kind: DeckKind) => rows.find(d => d.id === choice[kind] && d.kind === kind);
    if (!DECK_KINDS.some(fits)) return out;
    const members = await this.members(room);
    const pictures = await this.decks.pictures(rows.map(d => d.id));
    for (const kind of DECK_KINDS) {
      const d = fits(kind);
      const v = d && members.includes(d.ownerId) ? this.view(d, pictures.get(d.id) ?? []) : null;
      out[kind] = v && shown(v) ? v : null;
    }
    return out;
  }

  /** The creators of these creations (those still there). */
  async owners(ids: string[]) {
    if (!ids.length) return new Map<string, string>();
    const rows = await this.db
      .select({ id: cardDesigns.id, owner: cardDesigns.ownerId })
      .from(cardDesigns)
      .where(inArray(cardDesigns.id, ids));
    return new Map(rows.map(r => [r.id, r.owner]));
  }

  private view(d: DesignRow, pictures: PictureRow[]): RoomDeckView {
    const url = (id: string) => this.media.url(id);
    return {
      id: d.id,
      kind: d.kind as DeckKind,
      name: d.name,
      owner: d.ownerId,
      bordered: d.bordered,
      mirrored: d.mirrored,
      cards: Object.fromEntries(pictures.map(p => [String(p.card), tableOf(p.m, url)])),
      names: d.kind === 'bots' ? (d.names ?? null) : null,
      updatedAt: d.updatedAt.getTime(),
    };
  }
}
