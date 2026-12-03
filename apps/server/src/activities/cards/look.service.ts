// The cards' look at the table (openspec: add-decks-app, « Apparence des cartes à la table »): the host chooses the
// trumps and the back among the creations of the room's current members (cards:look, a setting of the table kept in
// the room's rules: `settings.look`, null: Classique), and the table shows a snapshot of them read again at each new
// deal (CardsTable.dealing; a new hand at the Hold'em) and when the room is loaded: neither the host's choice nor the
// creator's changes alter a deal being played, nor the one just finished. A choice whose creation is gone or whose
// creator left the room goes back to Classique (the deal being played keeps its cards).
import { Injectable, type OnModuleInit } from '@nestjs/common';
import type { DeckKind, LookChoice } from '@slopesque/shared';
import { RoomDecks } from '../../decks/room-decks.service.js';
import { DecksService } from '../../decks/decks.service.js';
import { UserError } from '../../errors.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { requireHost } from '../../rooms/room-rules.js';
import { CardsTable } from './table.service.js';

const KINDS: readonly DeckKind[] = ['trumps', 'back'];

@Injectable()
export class TableLook implements OnModuleInit {
  constructor(
    private readonly table: CardsTable,
    private readonly rooms: RoomRegistry,
    private readonly decks: DecksService,
    private readonly roomDecks: RoomDecks,
  ) {}

  onModuleInit() {
    this.table.onDealing(rt => this.snapshot(rt));
    // a creation deleted, its creator gone from a room: the rooms showing it go back to Classique (from the next deal)
    this.decks.onGone(ids => this.forget(rt => ids.filter(id => KINDS.some(k => this.choice(rt)[k] === id))));
    this.roomDecks.onLeft(async (account, keys) => {
      for (const rt of this.rooms.all()) {
        if (!keys.includes(rt.room.key) || !rt.slots.cards) continue;
        const owners = await this.roomDecks.owners(KINDS.flatMap(k => this.choice(rt)[k] ?? []));
        await this.drop(rt, id => owners.get(id) === account);
      }
    });
  }

  /** The host's choice. */
  choice(rt: RoomRt): LookChoice {
    return rt.slots.cards.settings.look ?? { trumps: null, back: null };
  }

  /** cards:look (host): the trumps or the back, from the next deal (null: Classique); a creation the room may show. */
  async choose(rt: RoomRt, me: string, kind: DeckKind, id: string | null) {
    requireHost(rt, me);
    if (id && !(await this.roomDecks.resolve(rt.room, kind, id)))
      throw new UserError('Cette création n’est plus proposée : choisis-en une autre.');
    await this.table.saveSettings(rt, { look: { ...this.choice(rt), [kind]: id } });
    await this.table.emit(rt);
  }

  /** What the table shows, read again from the host's choice (a new deal, the room loaded); a choice no longer
   *  possible goes back to Classique. */
  async snapshot(rt: RoomRt) {
    const choice = this.choice(rt);
    const [trumps, back] = await Promise.all(KINDS.map(k => this.roomDecks.resolve(rt.room, k, choice[k])));
    rt.slots.cards.look = { trumps: trumps ?? null, back: back ?? null };
    if ((choice.trumps && !trumps) || (choice.back && !back))
      await this.table.saveSettings(rt, {
        look: { trumps: trumps ? choice.trumps : null, back: back ? choice.back : null },
      });
  }

  /** The loaded rooms whose choice `which` names: back to Classique. */
  private async forget(which: (rt: RoomRt) => string[]) {
    for (const rt of this.rooms.all()) {
      if (!rt.slots.cards) continue;
      const ids = which(rt);
      if (ids.length) await this.drop(rt, id => ids.includes(id));
    }
  }
  private async drop(rt: RoomRt, gone: (id: string) => boolean) {
    const choice = this.choice(rt),
      next = { trumps: choice.trumps, back: choice.back };
    for (const k of KINDS) if (next[k] && gone(next[k])) next[k] = null;
    if (next.trumps === choice.trumps && next.back === choice.back) return;
    await this.table.saveSettings(rt, { look: next });
    await this.table.emit(rt);
  }
}
