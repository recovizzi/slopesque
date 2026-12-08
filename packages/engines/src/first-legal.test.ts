// The first move the rules allow at a seat (`firstLegal`, what the server plays for a robot when the rules refuse its
// own move): at every step of whole seeded rounds played by the robots, it is accepted by the rules (tried on a copy),
// and it is the move each game says — pass or check before anything else, else the first card allowed.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Coinche as C, CoincheAI, Holdem as H, HoldemAI, Tarot as T, TarotAI, Tdc } from './index.js';
import { seeded } from './test-support.js';

beforeEach(() => void seeded(404));
afterEach(() => void vi.restoreAllMocks());

const seatsOf = (n: number) => Array.from({ length: n }, (_, i) => `s${i}`);

/** A Tarot move by the rules (false: refused). */
const tarotMove = (t: T.Tarot, seat: string, m: T.Move) =>
  'bid' in m
    ? T.bid(t, seat, m.bid)
    : 'call' in m
      ? T.call(t, seat, m.call)
      : 'discard' in m
        ? T.discard(t, m.discard)
        : T.play(t, seat, m.play);

describe('Tarot', () => {
  it.each([4, 5])('at %i: accepted at every step; pass, the first card callable, an écart, the first card legal', n => {
    let steps = 0;
    for (let deal = 0; deal < 6; deal++) {
      const t = T.deal(seatsOf(n), null);
      for (let k = 0; k < 400 && t.phase !== 'done'; k++, steps++) {
        const me = t.turn!,
          first = T.firstLegal(t, me);
        if (t.phase === 'bid') expect(first).toEqual({ bid: 'pass' });
        if (t.phase === 'call') expect(first).toEqual({ call: T.callable(t)[0]!.id });
        if (t.phase === 'dog') expect('discard' in first && first.discard).toHaveLength(T.ecartSize(t));
        if (t.phase === 'play') expect(first).toEqual({ play: T.legal(t, me)[0] });
        expect(tarotMove(structuredClone(t), me, first)).toBe(true);
        const d = TarotAI.decide(T.tarotView(t, me), me, 'facile', Math.random, T.play);
        expect(tarotMove(t, me, 'play' in d ? { play: d.play } : d)).toBe(true);
      }
    }
    expect(steps).toBeGreaterThan(100);
  });

  it('a move of another phase is refused, never thrown (the robot falls back on the first legal move)', () => {
    const t = T.deal(seatsOf(4), null),
      me = t.turn!;
    expect([T.call(t, me, 'H14'), T.discard(t, []), T.play(t, me, t.hands[me]![0]!)]).toEqual([false, false, false]);
    expect(t.phase).toBe('bid');
  });
});

describe('Coinche', () => {
  it('accepted at every step: pass at the bidding (a coinche answered too), else the first card legal', () => {
    let steps = 0;
    const g = C.newGame(seatsOf(4));
    for (let deal = 0; deal < 6; deal++) {
      if (deal) C.dealHand(g);
      for (let k = 0; k < 80 && g.phase !== 'done'; k++, steps++) {
        const me = g.turn!,
          first = C.firstLegal(g, me);
        expect(first).toEqual(g.phase === 'bid' ? { say: { kind: 'pass' } } : { play: C.legal(g, me)[0] });
        const copy = structuredClone(g);
        expect('say' in first ? C.bid(copy, me, first.say) : C.play(copy, me, first.play)).toBe(true);
        const d = CoincheAI.decide(C.coincheView(g, me), me, 'facile');
        expect(
          'say' in d
            ? C.bid(g, me, d.say)
            : C.play(
                g,
                me,
                g.hands[me]!.find(x => x.id === d.play.id)!,
              ),
        ).toBe(true);
      }
    }
    expect(steps).toBeGreaterThan(100);
  });
});

describe("Texas Hold'em", () => {
  it('accepted at every step: check when it may, else fold', () => {
    let steps = 0;
    const g = H.newGame(seatsOf(4));
    for (let k = 0; k < 2000 && !g.over; k++) {
      if (g.street === 'showdown') {
        H.dealHand(g);
        continue;
      }
      const me = g.turn!,
        first = H.firstLegal(g, me);
      expect(first).toEqual({ act: H.options(g, me)!.check ? 'check' : 'fold' });
      expect(H.act(structuredClone(g), me, first)).toBe(true);
      expect(H.act(g, me, HoldemAI.decide(H.holdemView(g, me), me, 'facile'))).toBe(true);
      steps++;
    }
    expect(steps).toBeGreaterThan(100);
  });
});

describe('Trou du cul', () => {
  it.each([3, 6])('at %i: accepted at every step; pass, else (leading) the lowest card', n => {
    let steps = 0,
      t: Tdc.Tdc | null = null;
    for (let round = 0; round < 3; round++) {
      t = Tdc.deal(seatsOf(n), t, id => id);
      for (let k = 0; k < 600 && t.turn; k++, steps++) {
        const me = t.turn,
          first = Tdc.firstLegal(t, me);
        const low = Math.min(...t.hands[me]!.map(c => c.r));
        expect(first).toEqual(t.trick.length ? { pass: true } : { play: [expect.objectContaining({ r: low })] });
        const copy = structuredClone(t);
        expect('play' in first ? Tdc.play(copy, me, first.play) : Tdc.pass(copy, me)).toBe(true);
        const m = Tdc.botMove(Tdc.tdcView(t, me), me);
        expect('play' in m ? Tdc.play(t, me, m.play) : Tdc.pass(t, me)).toBe(true);
      }
    }
    expect(steps).toBeGreaterThan(100);
  });
});
