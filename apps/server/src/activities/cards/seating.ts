// Who sits at the card table (openspec: fix-seating-order, « Prendre une place »): a player takes a robot's seat
// (Table.join: his own first), waits for one when none is left (the wait list, seated at the next deal — never at the
// Hold'em), another number of seats keeps every player (Table.resize: only robots lose a seat, neutral ones first),
// another game or activity frees every seat. Part of CardsTable (its `seating`), which says the games' words.
import { Table } from '@slopesque/engines';
import { CARD_PLAYERS, type CardGameKey } from '@slopesque/shared';
import type { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import type { RoomVoice } from '../../rooms/room-voice.service.js';
import { SEATS_FREED, type CardGame, type TableRt } from './table.js';

/** What the seating asks of the table that holds it (the table passes itself). */
export interface SeatingTable {
  current(rt: RoomRt): CardGame;
  inRound(rt: RoomRt): boolean;
  clear(rt: RoomRt): void;
  botNames(rt: RoomRt): string[] | undefined;
  saveSettings(rt: RoomRt, changed: Partial<TableRt['settings']>): Promise<void>;
}

export class TableSeating {
  constructor(
    private readonly table: SeatingTable,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
  ) {}

  /** The players seated at the table now. */
  seated(rt: RoomRt) {
    return rt.slots.cards.seats.flatMap(s => (s.player ? [s.player] : []));
  }
  /** Why the host may not give `game` `players` seats now, or null: never fewer seats than players seated at its
   *  table — only robots lose a seat. */
  tooFew(rt: RoomRt, game: CardGameKey, players: number) {
    const n = rt.slots.cards.game === game ? this.seated(rt).length : 0;
    return players < n ? `${n} joueurs sont assis : pas moins de ${n} places.` : null;
  }

  /** The table of a card game before a deal, or the host's number of seats out of a round: another game frees every
   *  seat (free); the same game is brought to the host's number (Table.resize: only robots lose a seat, neutral ones
   *  first, the kept seats keep their memory) — never fewer seats than its players (those seated since the host chose
   *  fewer keep it large enough), grown for the players waiting up to the game's largest size; his setting follows,
   *  said —, then the players waiting sit, in their order. */
  async prepare(rt: RoomRt, game: CardGameKey) {
    const c = rt.slots.cards;
    if (c.game !== game) return void (await this.free(rt, game, SEATS_FREED.game));
    if (this.table.inRound(rt)) return;
    const seated = this.seated(rt).length,
      setting = c.settings[game],
      kept = Table.seatsFor(CARD_PLAYERS[game], seated, setting),
      n = Table.seatsFor(CARD_PLAYERS[game], seated + c.waiting.length, setting);
    if (n !== setting) {
      await this.table.saveSettings(rt, { [game]: n });
      const waited = n - kept;
      await this.voice.say(
        rt,
        n > kept
          ? `La table passe à ${n} places : ${waited > 1 ? `${waited} joueurs attendaient` : '1 joueur attendait'} une place.`
          : `La table garde ${n} places : ${seated} joueurs y sont assis.`,
      );
    }
    if (c.seats.length !== n) {
      c.seats = Table.resize(c.seats, n, this.table.botNames(rt));
      this.table.clear(rt); // another table: its last round goes
      c.paid = {};
    }
    await this.seatWaiting(rt);
  }

  /** The players waiting take the robots' seats, in their order (Table.join: his own first), said; the others wait
   *  on. */
  async seatWaiting(rt: RoomRt) {
    const c = rt.slots.cards;
    while (c.waiting.length) {
      const u = c.waiting[0]!,
        r = await this.sit(rt, u);
      if (r === 'full') return;
      c.waiting = c.waiting.filter(x => x !== u);
      if (r === 'seated') continue;
      const name = await this.members.nameOf(rt, u);
      await this.voice.say(rt, `${name}, qui attendait, prend la place ${c.seats.indexOf(r.seat) + 1}.`);
    }
  }
  /** A player takes a seat a robot plays (Table.join; the Hold'em: never an eliminated one), at once: a player, not a
   *  spectator. */
  async sit(rt: RoomRt, user: string) {
    const c = rt.slots.cards,
      out = this.table.current(rt).out?.(rt);
    const r = Table.join(out ? c.seats.filter(s => !out.includes(s.id)) : c.seats, user);
    if (typeof r === 'string') return r;
    c.seats = c.seats.map(s => (s.id === r.seat.id ? r.seat : s));
    await this.members.setPlaying(rt, user, true);
    return r;
  }

  /** Every seat freed (an activity change, another game: openspec fix-seating-order): a new table of `game`, robots
   *  only, remembering no player, nobody waiting; who sat there is no longer a player (the switch clears them all;
   *  another game dealt from elsewhere does it here), said when someone sat or waited: how many lost their seat or
   *  their wait. */
  async free(rt: RoomRt, game: CardGameKey, line: string) {
    const lost = this.seated(rt),
      waited = rt.slots.cards.waiting.length;
    rt.slots.cards.waiting = [];
    this.set(rt, game, []);
    for (const u of lost) await this.members.setPlaying(rt, u, false);
    if (lost.length || waited) await this.voice.say(rt, line, true);
    return lost.length + waited;
  }
  /** A new table of `game`, `players` seated then robots (a new table remembers no seat held or freed). */
  set(rt: RoomRt, game: CardGameKey, players: string[]) {
    const c = rt.slots.cards,
      n = c.settings[game];
    c.seats = Table.seatTable(players, n, this.table.botNames(rt));
    c.game = game;
    this.table.clear(rt);
    c.paid = {};
  }
}
