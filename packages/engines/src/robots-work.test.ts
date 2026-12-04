// The « fort » robots stay quick enough for a table (a decision while the others wait): their work is counted — the
// hands evaluated (Hold'em), the cards played in their simulations (Tarot) — and bounded, rather than timed (a clock
// depends on the machine: a CI runner once took 486 ms for a 400 ms limit). The bounds are each robot's design: change
// the number of deals or worlds it simulates, and this test says so. On a seeded random source: the same work each run.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Holdem as H, HoldemAI, Tarot as T, TarotAI } from './index.js';
import { counted, mulberry32, seeded } from './test-support.js';

// the evaluator of 7 cards, counted (what a Monte Carlo deal of the Hold'em costs)
vi.mock(import('./holdem/cards.js'), async original => {
  const m = await original();
  return { ...m, evaluate: vi.fn(m.evaluate) };
});
const evaluate = vi.mocked(H.evaluate);

beforeEach(() => void seeded(7));
afterEach(() => void vi.restoreAllMocks());

describe("Hold'em « fort »: the Monte Carlo count, bounded", () => {
  /** 2 000 deals of the hidden cards; in each, my hand and at most the 7 opponents' evaluated. */
  const DEALS = 2000,
    MAX_EVALS = DEALS * 8;

  /** A table of 8 on the flop, everyone in; `raised`: two of them raised before it (their hands guessed again, up to
   *  6 more times each). */
  function flop(raised: boolean) {
    const g = H.newGame(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'], { stack: 1000, every: 10 });
    for (let k = 0; g.street === 'preflop' && g.turn; k++) {
      const o = H.options(g, g.turn)!;
      H.act(g, g.turn, raised && k < 2 ? { act: 'raise', to: o.raise!.min } : { act: o.check ? 'check' : 'call' });
    }
    expect(g.street).toBe('flop');
    return g;
  }

  it.each([false, true])('a decision at 8 on the flop (raises before it: %s)', raised => {
    const g = flop(raised),
      me = g.turn!,
      rng = counted(mulberry32(1));
    evaluate.mockClear();
    const m = HoldemAI.decide(H.holdemView(g, me), me, 'fort', rng);
    expect(H.act(g, me, m)).toBe(true);
    const evals = evaluate.mock.calls.length;
    expect(evals).toBeGreaterThan(DEALS); // the count ran: at least my hand in each deal
    expect(evals).toBeLessThanOrEqual(MAX_EVALS);
    // the cards drawn: 7 hands (each guessed again 6 times at most) and the 2 cards to come, in each deal
    expect(rng.draws).toBeLessThanOrEqual(DEALS * (7 * 2 * 7 + 2 + 7 * 7) + 20);
  });

  it('the same decision for the same view and chance', () => {
    const g = flop(true),
      me = g.turn!,
      v = H.holdemView(g, me);
    expect(HoldemAI.decide(v, me, 'fort', mulberry32(3))).toEqual(HoldemAI.decide(v, me, 'fort', mulberry32(3)));
  });
});

describe('Tarot « fort »: the simulated deals, bounded', () => {
  /** 24 possible deals; in each, every card I may play, then the rest of the deal (72 cards at 4 at most). */
  const WORLDS = 24,
    CARDS = 72;

  /** A deal at 4 bid and discarded by the robots, at its first card. */
  function firstCard() {
    let t: T.Tarot | null = null;
    while (t?.phase !== 'play') {
      t = T.deal(['a', 'b', 'c', 'd'], t);
      for (let k = 0; k < 20 && t.phase !== 'play' && t.phase !== 'done'; k++) {
        const me = t.phase === 'bid' ? t.turn! : t.taker!,
          d = TarotAI.decide(T.tarotView(t, me), me, 'moyen', Math.random, T.play);
        if ('bid' in d) T.bid(t, me, d.bid);
        else if ('call' in d) T.call(t, me, d.call);
        else if ('discard' in d) T.discard(t, d.discard);
      }
    }
    return t;
  }

  it.each([false, true])('the first card of a deal at 4 (the taker leads: %s)', taker => {
    const t = firstCard(),
      me = taker ? t.taker! : t.turn!;
    t.turn = me;
    const choices = T.legal(t, me).length,
      rng = counted(mulberry32(1));
    let plays = 0;
    const play = (w: T.Tarot, id: string, c: T.TCard) => (plays++, T.play(w, id, c));
    const d = TarotAI.decide(T.tarotView(t, me), me, 'fort', rng, play);
    expect('play' in d).toBe(true);
    expect(plays).toBeGreaterThan(WORLDS * choices); // the deals were played out
    expect(plays).toBeLessThanOrEqual(WORLDS * choices * CARDS);
    // a world drawn (30 tries at most, the unseen cards shuffled and placed), then the quick plays
    expect(rng.draws).toBeLessThanOrEqual(WORLDS * 30 * 54 * 8 + plays * 2 + 20);
  });
});
