// The card table's timers (a robot's move, the next hand or deal): a step runs only while its room is played and its
// game is the table's, and never fails out of its timer — a rejected promise left there is an unhandled rejection,
// which stops the server and every room with it. A step that fails because its room was deleted meanwhile ends there
// (said at the log level). Any other failure is logged as an error (the room, the game, what it did); the
// table then looks again at whose turn it is (the game's `after`: the robots, the next deal, the clock of a player's
// turn) a moment later, unless the game already scheduled its next step; after MAX_FAILURES failures in a row it stops
// and says it in the log: a player's move or « Distribuer » starts it again.
import type { Logger } from '@nestjs/common';
import type { CardGameKey } from '@slopesque/shared';
import type { RoomRt } from '../../rooms/room-rt.js';
import type { CardGame } from './table.js';

/** What the timers need of the table. */
interface TimedTable {
  isLive(rt: RoomRt): boolean;
  game(key: CardGameKey): CardGame;
}

/** Failures in a row (steps and recoveries) before the table stops. */
export const MAX_FAILURES = 3;
/** The pause before the table looks again at whose turn it is, after the n-th failure in a row: n × RETRY_MS. */
export const RETRY_MS = 1000;

export class TableTimers {
  /** Each room's failures in a row (a step that succeeds, not a recovery, starts the count again). */
  private readonly failures = new WeakMap<RoomRt, number>();

  constructor(
    private readonly table: TimedTable,
    private readonly log: Logger,
  ) {}

  schedule(rt: RoomRt, game: CardGameKey, what: string, step: () => Promise<void>, ms: number, retry = false) {
    const timer: NodeJS.Timeout = setTimeout(() => void this.run(rt, game, what, step, timer, retry), ms);
    rt.slots.cards.robot = timer;
  }

  private async run(
    rt: RoomRt,
    game: CardGameKey,
    what: string,
    step: () => Promise<void>,
    timer: NodeJS.Timeout,
    retry: boolean,
  ) {
    try {
      if (!this.table.isLive(rt) || rt.slots.cards.game !== game) return; // the room deleted, or another game since
      await step();
      if (!retry) this.failures.delete(rt);
    } catch (e) {
      this.failed(rt, game, what, e, timer);
    }
  }

  /** A step failed: logged; the table looks again at whose turn it is, unless its game already scheduled the next
   *  step (the failure came after it) or a player's action did; the MAX_FAILURES-th in a row stops the table. */
  private failed(rt: RoomRt, game: CardGameKey, what: string, e: unknown, timer: NodeJS.Timeout) {
    if (!this.table.isLive(rt)) {
      // deleted by the console during the step (its lines can't be written any more): nothing to go on with
      this.log.log(`${where(rt, game)}: ${what} stopped, the room was deleted (${String(e)})`);
      return;
    }
    const n = (this.failures.get(rt) ?? 0) + 1,
      c = rt.slots.cards;
    this.failures.set(rt, n);
    this.report(rt, game, `${what} (failure ${n}/${MAX_FAILURES} in a row)`, e);
    if (n >= MAX_FAILURES) {
      if (c.robot) clearTimeout(c.robot);
      c.robot = null; // « Distribuer » may go on with a game stopped between two deals
      this.log.error(`${where(rt, game)}: the table stops; a player's move or « Distribuer » starts it again`);
      return;
    }
    if (c.robot !== null && c.robot !== timer) return; // the next step is already on its way
    const again = () => {
      const g = this.table.game(game);
      return g.after(rt, g.turn(rt)); // the same turn: its clock goes on
    };
    this.schedule(rt, game, 'looking again at whose turn it is', again, RETRY_MS * n, true);
  }

  /** An error of the table's timers, with its room and game (never thrown). */
  report(rt: RoomRt, game: CardGameKey, what: string, e: unknown) {
    const error = e instanceof Error ? e : new Error(String(e));
    this.log.error(`${where(rt, game)}: ${what} failed: ${error.message}`, error.stack);
  }
}

const where = (rt: RoomRt, game: CardGameKey) => `room ${rt.room.key} (${rt.room.id}), ${game}`;
