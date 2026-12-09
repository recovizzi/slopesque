// The Tarot's own option at the table (openspec: define-game-concept, Tarot): the won tricks shown or not. Its intent is
// tarot:set-tricks-visible; its part of the table's view: `tricksVisible`. (The trumps' pictures are the cards' look, chosen
// by the host among the players' creations: activities/cards/look.service.ts, openspec add-decks-app.)
import { Injectable } from '@nestjs/common';
import type { CardsView } from '@slopesque/shared';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { requireHost } from '../../../rooms/room-rules.js';
import { CardsTable } from '../table.service.js';

interface TarotOptionsRt {
  /** The won tricks can be looked at (the host's choice, not saved: shown when the room starts being played). */
  tricksVisible: boolean;
}
declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    tarotOptions: TarotOptionsRt;
  }
}

@Injectable()
export class TarotOptions {
  constructor(private readonly table: CardsTable) {}

  /** A room that starts being played: the tricks shown. */
  init(rt: RoomRt) {
    rt.slots.tarotOptions = { tricksVisible: true };
  }

  /** Its part of the table's view, whatever the game. */
  view(rt: RoomRt): Pick<CardsView, 'tricksVisible'> {
    return { tricksVisible: rt.slots.tarotOptions.tricksVisible };
  }

  /** tarot:set-tricks-visible (host): the won tricks shown or hidden. */
  async tricks(rt: RoomRt, me: string, visible: boolean) {
    requireHost(rt, me);
    rt.slots.tarotOptions.tricksVisible = visible;
    await this.table.emit(rt);
  }
}
