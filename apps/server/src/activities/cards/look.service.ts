// The cards' look at the table (openspec: add-decks-app, « Apparence des cartes à la table »): the host chooses the
// trumps and the back among the creations of the room's current members (cards:look, a setting of the table kept in
// the room's rules: `settings.look`, null: Classique), and the table shows a snapshot of them read again at each new
// deal (CardsTable.dealing; a new hand at the Hold'em) and when the room is loaded: neither the host's choice nor the
// creator's changes alter a deal being played, nor the one just finished. A choice whose creation is gone or whose
// creator left the room goes back to Classique (the deal being played keeps its cards).
// The robots' names (« bots ») are read again at a new round only — not at the Hold'em's next hand nor the Coinche's
// next deal, whose game is the round —: a robot keeps its name through a game; a set that changed renames them all.
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { Table } from '@slopesque/engines';
import type { DeckKind, LookChoice } from '@slopesque/shared';
import { RoomDecks } from '../../decks/room-decks.service.js';
import { DecksService } from '../../decks/decks.service.js';
import { UserError } from '../../errors.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { requireHost } from '../../rooms/room-rules.js';
import { CardsTable } from './table.service.js';

const KINDS: readonly DeckKind[] = ['trumps', 'back', 'bots'];
const same = (a: readonly string[] | null | undefined, b: readonly string[] | null | undefined) =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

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

  /** The host's choice (a room saved before the robots' names has none for them: Slopesque's). */
  choice(rt: RoomRt): LookChoice {
    const saved: Partial<LookChoice> = rt.slots.cards.settings.look ?? {};
    return { trumps: saved.trumps ?? null, back: saved.back ?? null, bots: saved.bots ?? null };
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
    const c = rt.slots.cards,
      choice = this.choice(rt),
      kept = this.table.inRound(rt); // a new hand or deal of the same game: its robots keep their names
    c.settings.look = choice; // every kind there (the view sends it whole)
    const [trumps = null, back = null, bots = null] = await Promise.all(
      KINDS.map(k => (k === 'bots' && kept ? c.look.bots : this.roomDecks.resolve(rt.room, k, choice[k]))),
    );
    if (!same(bots?.names, c.look.bots?.names)) c.seats = Table.renameBots(c.seats, bots?.names ?? undefined);
    c.look = { trumps, back, bots };
    const next = {
      trumps: trumps && choice.trumps,
      back: back && choice.back,
      bots: kept ? choice.bots : bots && choice.bots,
    };
    if (KINDS.some(k => next[k] !== choice[k])) await this.table.saveSettings(rt, { look: next });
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
      next = { ...choice };
    for (const k of KINDS) if (next[k] && gone(next[k])) next[k] = null;
    if (KINDS.every(k => next[k] === choice[k])) return;
    await this.table.saveSettings(rt, { look: next });
    await this.table.emit(rt);
  }
}
