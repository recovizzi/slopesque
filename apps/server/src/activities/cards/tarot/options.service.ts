// The Tarot's own options at the table (openspec: define-game-concept, Tarot): the won tricks shown or not, the
// trumps' pictures (each trump dressed with a picture of the room, kept in `trump_art`). Its intents are tarot:tricks,
// tarot:art, tarot:art-reset; its part of the table's view: `showTricks`, `art` (CardsView, as before).
import { Inject, Injectable } from '@nestjs/common';
import { and, eq } from 'drizzle-orm';
import type { CardsView } from '@slopesque/shared';
import { DB, type Db } from '../../../db/db.module.js';
import { trumpArt } from '../../../db/schema.js';
import { MediaService } from '../../../media/media.service.js';
import { RoomRegistry } from '../../../rooms/room-registry.js';
import { RoomVoice } from '../../../rooms/room-voice.service.js';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { CardsTable } from '../table.service.js';

export interface TarotOptionsRt {
  /** The won tricks can be looked at (the host's choice, not saved: shown when the room starts being played). */
  showTricks: boolean;
  /** The room's pictures of the trumps (« 0 » the Excuse … « 21 »), their media. */
  art: Record<string, string>;
}
declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    tarotOptions: TarotOptionsRt;
  }
}

@Injectable()
export class TarotOptions {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly rooms: RoomRegistry,
    private readonly voice: RoomVoice,
    private readonly table: CardsTable,
    private readonly media: MediaService,
  ) {}

  /** A room that starts being played: the tricks shown, no picture yet (restore reads them). */
  init(rt: RoomRt) {
    rt.slots.tarotOptions = { showTricks: true, art: {} };
  }

  /** The trumps' pictures, from the database. */
  async restore(rt: RoomRt) {
    const art = rt.slots.tarotOptions.art;
    const rows = await this.db.select().from(trumpArt).where(eq(trumpArt.roomId, rt.room.id));
    for (const a of rows) art[a.card] = a.mediaId;
  }

  /** Its part of the table's view, whatever the game: the pictures as addresses. */
  view(rt: RoomRt): Pick<CardsView, 'showTricks' | 'art'> {
    const o = rt.slots.tarotOptions;
    const art = Object.fromEntries(Object.entries(o.art).map(([n, id]) => [n, this.media.url(id)]));
    return { showTricks: o.showTricks, art };
  }

  /** tarot:tricks (host): the won tricks shown or hidden. */
  async tricks(rt: RoomRt, me: string, show: boolean) {
    this.rooms.hostOnly(rt, me);
    rt.slots.tarotOptions.showTricks = show;
    await this.table.emit(rt);
  }

  /** A trump dressed with a picture (its « trump » format), or given back its default look (null). */
  async art(rt: RoomRt, me: string, card: number, mediaId: string | null) {
    this.rooms.hostOnly(rt, me);
    const art = rt.slots.tarotOptions.art,
      key = String(card),
      old = art[key];
    if (mediaId) {
      const m = await this.media.picture(mediaId, 'trump');
      await this.db
        .insert(trumpArt)
        .values({ roomId: rt.room.id, card: key, mediaId: m.id })
        .onConflictDoUpdate({ target: [trumpArt.roomId, trumpArt.card], set: { mediaId: m.id } });
      art[key] = m.id;
    } else {
      await this.db.delete(trumpArt).where(and(eq(trumpArt.roomId, rt.room.id), eq(trumpArt.card, key)));
      delete art[key];
    }
    if (old && old !== mediaId) void this.media.sweep([old]); // no longer used: deleted (unless used elsewhere)
    await this.table.emit(rt);
  }

  /** tarot:art-reset (host): every trump back to its default look. */
  async artReset(rt: RoomRt, me: string) {
    this.rooms.hostOnly(rt, me);
    const old = Object.values(rt.slots.tarotOptions.art);
    await this.db.delete(trumpArt).where(eq(trumpArt.roomId, rt.room.id));
    rt.slots.tarotOptions.art = {};
    if (old.length) void this.media.sweep(old);
    await this.voice.say(rt, 'Les atouts reprennent leur habillage par défaut.');
    await this.table.emit(rt);
  }
}
