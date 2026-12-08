// The lifecycle of a round at the card table, the same for every game (openspec: refactor-card-rounds): « Distribuer »
// (a new round, or the next deal of a round stopped between two), the next deal of a round of several, a player's move
// and a robot's (the first legal move when the rules refuse its own), then the step that follows each — the clock of
// the turn, the count once (points, Palmarès, the seats of the players who left freed and said), the robots, the next
// deal. A game gives only its rules, by the CardGame's hooks (table.ts). Part of CardsTable (its `rounds`).
import type { Logger } from '@nestjs/common';
import { KICK_AFTER_MS, Table } from '@slopesque/engines';
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { UserError } from '../../errors.js';
import type { ActivitySwitch } from '../../rooms/activity-switch.service.js';
import type { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRegistry } from '../../rooms/room-registry.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import type { RoomVoice } from '../../rooms/room-voice.service.js';
import type { Scores } from '../../rooms/scores.service.js';
import type { Palmares } from '../palmares/palmares.service.js';
import type { TableSeating } from './seating.js';
import type { CardGame, Next, TableRt } from './table.js';
import { TableTimers } from './timers.js';

/** What the rounds ask of the table that holds them (the table passes itself). */
export interface RoundsTable {
  readonly seating: TableSeating;
  readonly robotDelay: number;
  game(key: CardGameKey): CardGame;
  current(rt: RoomRt): CardGame;
  dealing(rt: RoomRt): Promise<void>;
  botNames(rt: RoomRt): string[] | undefined;
  emit(rt: RoomRt): Promise<void>;
  clear(rt: RoomRt): void;
}

/** The room's services the rounds speak to. */
export interface RoundsServices {
  rooms: RoomRegistry;
  members: RoomMembers;
  voice: RoomVoice;
  scores: Scores;
  palmares: Palmares;
  switcher: ActivitySwitch;
}

export class TableRounds {
  /** The table's timers: each step run so that it never fails out of its timer. */
  private readonly timers: TableTimers;

  constructor(
    private readonly table: RoundsTable,
    private readonly core: RoundsServices,
    private readonly log: Logger,
  ) {
    this.timers = new TableTimers(
      { isLive: rt => core.rooms.isLive(rt), retry: rt => this.after(rt, this.table.current(rt).turn(rt)) },
      log,
    );
  }

  /** « Distribuer »: a new round of `key`; its round being played: refused (its `busy`), unless it is between two
   *  deals with no step on its way (the table stopped after its failures): the next deal. */
  async deal(rt: RoomRt, key: CardGameKey) {
    const c = rt.slots.cards,
      g = this.table.game(key);
    if (c.game === key && g.inRound(rt)) {
      if (g.turn(rt) !== null || c.robot) throw new UserError(g.busy);
      return this.nextDeal(rt, g);
    }
    await this.start(rt, g);
  }

  /** A new round: the table prepared (another game: every seat freed; the host's number of seats; the players waiting
   *  seated), the deal's look read again, each seat's points to whoever sits there now; the game deals; the room
   *  plays it (Cartes entered from another activity), then the chat says it. */
  private async start(rt: RoomRt, g: CardGame) {
    const c = rt.slots.cards;
    await this.table.seating.prepare(rt, g.key);
    await this.table.dealing(rt);
    this.credit(rt);
    c.paid = {};
    c.settled = false;
    const lines = await g.start(rt);
    await this.core.rooms.setLive(rt, 'cards', g.key);
    c.turnSince = Date.now();
    await this.core.switcher.enter(rt, cardsChoice(g.key));
    for (const line of lines) await this.core.voice.say(rt, line);
    await this.after(rt);
  }

  /** The next deal of a round of several (or its end, the game says); a game counted at each deal credits each seat
   *  again. */
  private async nextDeal(rt: RoomRt, g: CardGame) {
    const c = rt.slots.cards;
    if (!g.inRound(rt)) return;
    c.robot = null;
    const deal = g.nextDeal?.(rt);
    if (deal) {
      await this.table.dealing(rt);
      const lines = deal();
      if (g.countsEachDeal) {
        this.credit(rt);
        c.settled = false;
        c.paid = {};
      }
      for (const line of lines) await this.core.voice.say(rt, line);
    }
    c.turnSince = Date.now();
    await this.after(rt);
  }

  /** A player's move in the game played (`move`: his move built for his seat), checked by its rules. */
  async play<M>(rt: RoomRt, me: string, g: CardGame<M>, move: (seat: string) => M) {
    const c = rt.slots.cards,
      seat = Table.seatOfUser(c.seats, me);
    if (c.game !== g.key || !g.state(rt) || !seat) throw new UserError("Tu n'es pas à la table.");
    if (g.turn(rt) !== seat.id) throw new UserError("Ce n'est pas ton tour.");
    const m = move(seat.id),
      done = g.play(rt, seat.id, m);
    if (!done) throw new UserError(g.refused(rt, seat.id, m));
    await this.after(rt, null, await done());
  }

  /** A robot's move, on its seat's view, at its turn: its own and, should the rules refuse it, the first legal one
   *  (said in the log), tried on the same round before anything else happens; what follows it (the chat, the count,
   *  the events) may fail: the table's timer logs it, the move is never played again. */
  private async robot(rt: RoomRt, g: CardGame) {
    const state = g.state(rt),
      seat = g.turn(rt);
    if (!state || seat === null || rt.slots.cards.seats.find(s => s.id === seat)?.player) return;
    const own = await g.decide(rt, seat);
    if (g.state(rt) !== state || g.turn(rt) !== seat) return; // changed meanwhile
    let done = g.play(rt, seat, own);
    if (!done) {
      this.log.warn(
        `room ${rt.room.key}, ${g.key}: the rules refused robot ${seat}'s move: the first legal one instead`,
      );
      done = g.play(rt, seat, g.firstLegal(rt, seat));
      if (!done) throw new Error(`No move for robot ${seat} (${g.key}).`);
    }
    await this.after(rt, null, await done());
  }

  /** After a step (a move with its pause, a change of seats): the clock of the turn (it goes on only when `before` is
   *  still the turn), the round's progress said, its count, then what comes next; the table shown. Before the first
   *  deal: the table shown. */
  async after(rt: RoomRt, before: string | null = null, pause = 1) {
    const g = this.table.current(rt);
    if (!g.state(rt)) return this.table.emit(rt);
    const next = g.next(rt, pause);
    this.restart(rt, g.turn(rt), before);
    await g.progress?.(rt);
    await this.count(rt, g);
    if (next) this.go(rt, g, next);
    await this.table.emit(rt);
  }

  /** The count due, once: each seat's points to its last player (a robot's seat: nobody's), his Palmarès entry, the
   *  chat's lines; the round over is no longer played (should the server restart); then the seats of the players who
   *  left get a robot's name, said. */
  private async count(rt: RoomRt, g: CardGame) {
    const c = rt.slots.cards;
    if (c.settled) return;
    const count = g.count(rt);
    if (!count) return;
    c.settled = true;
    if (!g.inRound(rt)) await this.core.rooms.setLive(rt, 'cards', null);
    const humans = c.seats.filter(s => s.scorer).length; // the Palmarès: alone with robots, it counts only as played
    for (const { seat, pts, record } of count.rows) {
      const uid = c.seats.find(s => s.id === seat)?.scorer ?? null;
      c.paid[seat] = uid;
      if (!uid) continue;
      if (pts) await this.core.scores.add(rt, uid, g.key, pts);
      await this.core.palmares.record(rt, g.key, { player: uid, ...record, humanCount: humans });
      await this.core.members.emit(rt, uid);
    }
    for (const line of await count.lines()) await this.core.voice.say(rt, line);
    const settled = Table.settle(c.seats, this.table.botNames(rt));
    c.seats = settled.seats;
    for (const u of settled.freed)
      await this.core.voice.say(
        rt,
        `${await this.core.members.nameOf(rt, u)} a quitté la table : un robot prend sa place.`,
      );
  }

  /** What comes next: a robot's move after its pause, a player's turn waited for, the next deal or a new round after
   *  theirs (on the same round only). */
  private go(rt: RoomRt, g: CardGame, next: NonNullable<Next>) {
    if ('turn' in next) {
      if (rt.slots.cards.seats.find(s => s.id === next.turn)?.player) this.waitFor(rt);
      else this.timers.schedule(rt, g.key, "a robot's move", () => this.robot(rt, g), next.ms);
      return;
    }
    const state = g.state(rt),
      deal = next.deal === 'next' ? () => this.nextDeal(rt, g) : () => this.start(rt, g);
    const step = async () => {
      if (g.state(rt) === state) await deal();
    };
    this.timers.schedule(rt, g.key, next.what, step, next.ms);
  }

  /** The round dropped (the activity changes): its timers stopped, nothing counted, no longer played. */
  async cancel(rt: RoomRt) {
    const c = rt.slots.cards;
    this.stop(rt);
    this.table.clear(rt);
    c.paid = {};
    c.settled = false;
    await this.core.rooms.setLive(rt, 'cards', null);
  }

  /** A new round, or a new deal of a game counted at each deal: each seat's points go to whoever sits there now. */
  private credit(rt: RoomRt) {
    rt.slots.cards.seats = rt.slots.cards.seats.map(s => ({ ...s, scorer: s.player }));
  }

  /** A step of the round: the clock of the turn starts again unless the turn is still `before`'s; the timers of the
   *  step before go. */
  private restart(rt: RoomRt, turn: string | null, before: string | null) {
    const c = rt.slots.cards;
    if (turn !== before) c.turnSince = Date.now();
    this.stop(rt);
  }

  /** A player's turn: at 30 s, the « Exclure ? » button appears on his seat (a failed event logged, never thrown). */
  private waitFor(rt: RoomRt) {
    rt.slots.cards.late = setTimeout(
      () =>
        void this.table.emit(rt).catch((e: unknown) => this.timers.report(rt, rt.slots.cards.game, 'the late seat', e)),
      KICK_AFTER_MS + 200,
    );
  }

  /** The table's timers stopped (a step that starts, the round cancelled, the server stopping). */
  stop(rt: RoomRt) {
    const c = rt.slots.cards as TableRt | undefined;
    if (c?.robot) clearTimeout(c.robot);
    if (c?.late) clearTimeout(c.late);
    if (c) c.robot = c.late = null;
  }
}
