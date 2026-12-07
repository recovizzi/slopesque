// The Tarot's and the Coinche's counts step by step (what the results show): each step's value, and their sum is the
// mark the count gives (openspec refactor-architecture, card-games « Résultats lisibles d'un coup d'œil »).
import { describe, expect, it } from 'vitest';
import { Coinche as C, Tarot as T, TarotAI } from './index.js';

describe('Tarot: the count step by step', () => {
  it('a Garde made by 12 with the Petit au bout: 25, 12, 10, × 2 → 94; the poignée and the chelem after', () => {
    const won = { bid: 'garde', won: true, made: 53, need: 41, petit: 'taker', handfuls: 0, chelem: 0 } as const;
    expect(T.scoreSteps(won)).toEqual({
      gap: 12,
      base: 25,
      ecart: 12,
      petit: 10,
      mult: 2,
      deal: 94,
      handfuls: 0,
      chelem: 0,
      score: 94,
    });
    expect(T.scoreSteps({ ...won, handfuls: 20, chelem: 200 }).score).toBe(314);
  });
  it('a fall: every step against the taker; half a point rounded; the defence takes the Petit au bout', () => {
    const s = T.scoreSteps({
      bid: 'prise',
      won: false,
      made: 36.5,
      need: 51,
      petit: 'defense',
      handfuls: -20,
      chelem: 0,
    });
    expect([s.gap, s.base, s.ecart, s.petit, s.mult, s.deal, s.score]).toEqual([15, -25, -15, -10, 1, -50, -70]);
  });
  it("the shares: at 4 the taker 3 times; at 5 with a partner 2 and 1; at 5 alone 4; each defender's −1", () => {
    expect(T.markShares(4, false)).toEqual({ taker: 3, partner: 0, defender: -1, defenders: 3 });
    expect(T.markShares(5, true)).toEqual({ taker: 2, partner: 1, defender: -1, defenders: 3 });
    expect(T.markShares(5, false)).toEqual({ taker: 4, partner: 0, defender: -1, defenders: 4 });
  });
  it("a deal played out: the steps' sum is its score, the shares its marks", () => {
    for (const seats of [
      ['a', 'b', 'c', 'd'],
      ['a', 'b', 'c', 'd', 'e'],
    ]) {
      for (let n = 0, done = 0; n < 40 && done < 3; n++) {
        const t = T.deal(seats, null);
        for (let k = 0; k < 400 && t.phase !== 'done'; k++) {
          const id = t.turn!;
          if (t.phase === 'bid') T.bid(t, id, TarotAI.botBid(T.tarotView(t, id), id));
          else if (t.phase === 'call') T.call(t, t.taker!, TarotAI.botCall(T.tarotView(t, t.taker)));
          else if (t.phase === 'dog') T.discard(t, TarotAI.botDiscard(T.tarotView(t, t.taker)));
          else T.play(t, id, TarotAI.botPlay(T.tarotView(t, id), id));
        }
        const r = t.result;
        if (!r) continue;
        done++;
        expect(T.scoreSteps(r).score).toBe(r.score);
        const sh = T.markShares(seats.length, !!r.partner);
        expect(r.marks[r.taker]).toBe(sh.taker * r.score);
        if (r.partner) expect(r.marks[r.partner]).toBe(r.score);
      }
    }
  });
});

describe('Coinche: the count part by part', () => {
  const k = (value: number, mult: 1 | 2 | 4 = 1): C.Contract => ({ by: 'a', value, suit: 'H', mult });
  it('made: each team its tricks rounded, the bidders the contract × its multiplier; the belote to its team', () => {
    expect(C.scoreParts({ attack: 0, contract: k(100, 2), points: [104, 58], belote: 1, made: true })).toEqual([
      [
        { kind: 'cards', value: 100 },
        { kind: 'contract', value: 200 },
      ],
      [
        { kind: 'cards', value: 60 },
        { kind: 'belote', value: 20 },
      ],
    ]);
  });
  it('fallen: the defence 160 and the contract, the bidders their belote only; the capot 500 × its multiplier', () => {
    expect(C.scoreParts({ attack: 0, contract: k(100), points: [98, 64], belote: 0, made: false })).toEqual([
      [{ kind: 'belote', value: 20 }],
      [
        { kind: 'fallen', value: 160 },
        { kind: 'contract', value: 100 },
      ],
    ]);
    expect(C.scoreParts({ attack: 1, contract: k(C.CAPOT, 2), points: [0, 250], belote: null, made: true })).toEqual([
      [],
      [{ kind: 'capot', value: 1000 }],
    ]);
  });
  it('the points to make: the bid, 82 at least; by how much, the belote counted; the capot: none', () => {
    expect([C.needOf({ value: 80 }), C.needOf({ value: 100 })]).toEqual([82, 100]);
    const r: Omit<C.DealResult, 'made' | 'score' | 'capot'> = {
      attack: 0,
      contract: k(100),
      points: [98, 64],
      belote: null,
    };
    expect([C.margin(r), C.margin({ ...r, belote: 0 }), C.margin({ ...r, belote: 1 })]).toEqual([-2, 18, -2]);
    expect(C.margin({ ...r, contract: k(C.CAPOT) })).toBeNull();
  });
  it("a deal played out: each team's parts add up to its score", () => {
    for (let n = 0; n < 5; n++) {
      const g = C.newGame(['a', 'b', 'c', 'd']);
      C.bid(g, 'a', { kind: 'bid', value: 90, suit: 'S' });
      for (const s of ['b', 'c', 'd']) C.bid(g, s, { kind: 'pass' });
      for (let i = 0; i < 40 && g.phase === 'play'; i++) C.play(g, g.turn!, C.legal(g, g.turn!)[0]!);
      const r = g.result!,
        parts = C.scoreParts(r);
      expect(parts.map(ps => ps.reduce((x, p) => x + p.value, 0))).toEqual(r.score);
    }
  });
});
