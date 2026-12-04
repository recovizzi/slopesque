// The order of play around the table (openspec: fix-seating-order, card-games « Ordre du jeu autour de la table »),
// game by game: who leads, deals and speaks first at each deal, and every turn going on to the next seat in the
// table's order (s0, s1… then s0 again), skipping only the seats that don't play. Whole rounds played by the robots on
// a seeded random source (test-support.ts): the same deals and choices at each run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Coinche as C, CoincheAI, Tarot as T, TarotAI, Tdc } from './index.js';
import { seeded } from './test-support.js';

beforeEach(() => void seeded(2026));
afterEach(() => void vi.restoreAllMocks());

/** The table's seats, in its order. */
const table = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
/** The seat `k` places after `s` (its left). */
const next = (order: string[], s: string, k = 1) => order[(order.indexOf(s) + k) % order.length]!;
/** A game's phase, read again after a move (not narrowed by the loop's test). */
const phaseOf = (g: { phase: string }) => g.phase;
/** The first seat after `s` (`s` itself last) for which `ok`. */
const firstAfter = (order: string[], s: string, ok: (x: string) => boolean) =>
  Array.from({ length: order.length }, (_, i) => next(order, s, i + 1)).find(ok) ?? null;

describe('Trou du cul: the turn goes to the next seat still playing', () => {
  it.each([3, 4, 5, 6, 7, 8])('at %i: the 3 of clubs, then the Trou du cul leads; every turn to the left', n => {
    const seats = table(n);
    let t: Tdc.Tdc | null = null;
    for (let round = 1; round <= 3; round++) {
      const prev = t;
      t = Tdc.deal(seats, prev, id => id);
      const tdc = prev && Object.keys(prev.roles).find(s => prev.roles[s] === 'tdc');
      expect(t.turn).toBe(tdc ?? seats.find(s => t!.hands[s]!.some(c => c.id === '3C')));
      for (let k = 0; k < 500 && t.turn; k++) {
        const me = t.turn,
          m = Tdc.botMove(t, me);
        expect('play' in m ? Tdc.play(t, me, m.play) : Tdc.pass(t, me)).toBe(true);
        if (!t.turn) break;
        if (t.trick.length) {
          // the trick goes on: the next seat neither out nor passed in it
          expect(t.turn).toBe(firstAfter(seats, me, x => !t!.out.includes(x) && !t!.passed.includes(x)));
        } else {
          // the trick taken: its last player leads, or (out) the next seat still playing
          const last = t.lastTrick.at(-1)!.by;
          expect(t.turn).toBe(t.out.includes(last) ? firstAfter(seats, last, x => !t!.out.includes(x)) : last);
        }
      }
      expect(t.turn).toBeNull();
    }
  });
});

describe('Tarot: the first to speak moves on one seat at each deal', () => {
  /** A deal played by the robots (`allPass`: everyone passes), each turn checked; its first speaker. */
  function playDeal(t: T.Tarot, seats: string[], allPass: boolean) {
    const first = t.seats[0]!;
    let leads = 0;
    for (let k = 0; k < 400 && t.phase !== 'done'; k++) {
      const me = t.phase === 'dog' || t.phase === 'call' ? t.taker! : t.turn!;
      const phase = t.phase,
        tricks = t.winners.length;
      const d =
        allPass && phase === 'bid'
          ? { bid: 'pass' as const }
          : TarotAI.decide(T.tarotView(t, me), me, 'moyen', Math.random, T.play);
      if ('bid' in d) expect(T.bid(t, me, d.bid)).toBe(true);
      else if ('call' in d) expect(T.call(t, me, d.call)).toBe(true);
      else if ('discard' in d) expect(T.discard(t, d.discard)).toBe(true);
      else expect(T.play(t, me, d.play)).toBe(true);
      if (phase === 'bid' && t.phase === 'bid') expect(t.turn).toBe(next(seats, me));
      if (phase !== 'play' && t.phase === 'play') {
        expect(t.turn).toBe(first); // the first to speak leads the first trick
        leads++;
      }
      if (phase === 'play' && t.phase === 'play')
        expect(t.turn).toBe(t.winners.length > tricks ? t.winners.at(-1) : next(seats, me));
    }
    expect(t.phase).toBe('done');
    return { first, leads };
  }

  it.each([4, 5])('at %i: seat 1 first, then one seat further each deal (all passing too)', n => {
    const seats = table(n);
    let t: T.Tarot | null = null;
    for (let deal = 1; deal <= 2 * n + 1; deal++) {
      t = T.deal(seats, t);
      expect(t.seats).toEqual(seats.map((_, i) => seats[(deal - 1 + i) % n])); // the table's order, from the first
      const { first, leads } = playDeal(t, seats, deal % 3 === 0);
      expect(first).toBe(seats[(deal - 1) % n]);
      expect(leads).toBe(t.taker ? 1 : 0); // a deal everyone passed is not played
      if (deal % 3 === 0) expect(t.taker).toBeNull();
    }
  });

  it('another number of seats: seat 1 first again', () => {
    let t = T.deal(table(4), null);
    t = T.deal(table(4), t);
    expect(t.turn).toBe('s1');
    expect(T.deal(table(5), t).turn).toBe('s0');
  });

  it('a chelem announced: the taker leads, whoever spoke first', () => {
    const t = T.deal(table(4), T.deal(table(4), null)); // s1 speaks first
    Object.assign(t, { phase: 'play', taker: 's3', bid: 'garde', turn: 's1' });
    expect(T.announceChelem(t, 's3')).toBe(true);
    expect(t.turn).toBe('s3');
  });
});

describe('Coinche: the dealer moves on, his left speaks and leads', () => {
  it('nine deals (four passes among them): dealer seat 4, then 1, 2…; each turn to the left, the winner leads', () => {
    const seats = table(4),
      g = C.newGame(seats, 1_000_000);
    for (let deal = 1; deal <= 9; deal++) {
      if (deal > 1) C.dealHand(g, true);
      expect(g.dealer).toBe(seats[(3 + deal - 1) % 4]);
      expect(g.turn).toBe(next(seats, g.dealer));
      const allPass = deal % 4 === 2;
      for (let k = 0; k < 200 && g.phase !== 'done'; k++) {
        const me = g.turn!,
          phase = g.phase,
          tricks = g.winners.length,
          coinched = !!g.coincheBy;
        const d = allPass ? { say: { kind: 'pass' as const } } : CoincheAI.decide(C.coincheView(g, me), me, 'moyen');
        expect('say' in d ? C.bid(g, me, d.say) : C.play(g, me, d.play)).toBe(true);
        if (phaseOf(g) === 'done') break;
        if (phase === 'bid' && g.phase === 'bid') {
          if (!coinched && g.coincheBy === me)
            expect(g.turn).toBe(next(seats, me)); // a bidder answers first…
          else if (coinched)
            expect(g.turn).toBe(next(seats, g.coincheBy!, 3)); // … then the other one
          else expect(g.turn).toBe(next(seats, me));
        }
        if (phase === 'bid' && g.phase === 'play') expect(g.turn).toBe(next(seats, g.dealer));
        if (phase === 'play') expect(g.turn).toBe(g.winners.length > tricks ? g.winners.at(-1) : next(seats, me));
      }
      expect(g.phase).toBe('done');
      if (allPass) expect(g.contract).toBeNull();
    }
  });
});
