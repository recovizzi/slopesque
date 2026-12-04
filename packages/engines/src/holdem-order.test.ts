// The Hold'em's order around the table (openspec: card-games, Texas Hold'em and « Ordre du jeu autour de la table »):
// the button moves on to the next seat still in the game at each hand, the blinds on its left (heads-up: the button is
// the small blind), the first to speak before and after the flop, every turn going to the left — set hands, and whole
// games played by the robots on a seeded random source (test-support.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Holdem as H, HoldemAI as AI } from './index.js';
import { seeded } from './test-support.js';

beforeEach(() => void seeded(2026));
afterEach(() => void vi.restoreAllMocks());

const table = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);
/** The seats after `s` in the table's order, `s` itself last. */
const fromLeft = (g: H.Holdem, s: string) =>
  g.seats.map((_, i) => g.seats[(g.seats.indexOf(s) + i + 1) % g.seats.length]!);
/** Still to play in this hand, with chips. */
const canAct = (g: H.Holdem, s: string) => g.inHand.includes(s) && !g.folded.includes(s) && g.stacks[s]! > 0;

describe("Hold'em: the button, the blinds, who speaks first", () => {
  // seats, the eliminated ones, the button before → the button, the blinds, first before the flop, first after it
  it.each([
    [2, [], 's1', ['s0', 's0', 's1', 's0', 's1']],
    [2, [], 's0', ['s1', 's1', 's0', 's1', 's0']],
    [3, [], 's2', ['s0', 's1', 's2', 's0', 's1']],
    [3, [], 's0', ['s1', 's2', 's0', 's1', 's2']],
    [6, [], 's5', ['s0', 's1', 's2', 's3', 's1']],
    [6, [], 's3', ['s4', 's5', 's0', 's1', 's5']],
    [5, ['s1', 's3'], 's0', ['s2', 's4', 's0', 's2', 's4']], // empty seats skipped
    [5, ['s1'], 's1', ['s2', 's3', 's4', 's0', 's3']], // the button's seat just eliminated: the next one still in
    [5, ['s1', 's2', 's4'], 's0', ['s3', 's3', 's0', 's3', 's0']], // down to two: heads-up
    [8, ['s0', 's7'], 's6', ['s1', 's2', 's3', 's4', 's2']], // round the table's end
  ] as [number, string[], string, string[]][])('%i seats, out %j, button was %s → %j', (n, out, before, want) => {
    const g = H.newGame(table(n), { stack: 1000, every: 0 });
    Object.assign(g, {
      out,
      button: before,
      stacks: Object.fromEntries(table(n).map(s => [s, out.includes(s) ? 0 : 1000])),
    });
    expect(H.dealHand(g)).toBe(true);
    const preflop = g.turn;
    while (g.street === 'preflop') H.act(g, g.turn!, { act: H.options(g, g.turn!)!.check ? 'check' : 'call' });
    expect([g.button, g.sbSeat, g.bbSeat, preflop, g.turn]).toEqual(want);
  });

  it.each([2, 3, 4, 5, 6, 7, 8])('%i seats, whole games by the robots: each hand and each turn in order', n => {
    for (const level of ['facile', 'moyen'] as AI.Level[]) {
      const g = H.newGame(table(n), { stack: 300, every: 2 });
      let button: string | null = null;
      for (let hand = 0; hand < 400 && !g.over; hand++) {
        // the button: the next seat still in the game (the first hand: any of them)
        if (button) expect(g.button).toBe(fromLeft(g, button).find(s => !g.out.includes(s)));
        button = g.button!;
        const live = H.alive(g),
          left = fromLeft(g, g.button!).filter(s => live.includes(s));
        expect(g.sbSeat).toBe(live.length === 2 ? g.button : left[0]);
        expect(g.bbSeat).toBe(fromLeft(g, g.sbSeat!).find(s => live.includes(s)));
        if (g.turn) expect(g.turn).toBe(fromLeft(g, g.bbSeat!).find(s => canAct(g, s)));
        for (let k = 0; k < 200 && g.turn; k++) {
          const me = g.turn,
            street = g.street;
          expect(H.act(g, me, AI.decide(H.holdemView(g, me), me, level))).toBe(true);
          if (!g.turn) break;
          if (g.street === street) {
            // the next seat to the left that still has to speak: those between had nothing to do
            const between = fromLeft(g, me).slice(0, fromLeft(g, me).indexOf(g.turn));
            for (const s of between)
              expect(!canAct(g, s) || (g.acted.includes(s) && (g.bets[s] ?? 0) === g.current), s).toBe(true);
          } else expect(g.turn).toBe(fromLeft(g, g.button!).find(s => canAct(g, s))); // after the flop: the button's left
        }
        if (!g.over) H.dealHand(g);
      }
      expect(g.over).toBe(true);
    }
  });
});
