// The Coinche on the spec's situations (openspec: card-games, Coinche): the bidding, the hand, the classic deal.
import { describe, expect, it } from 'vitest';
import { Coinche as C } from './index.js';

const cs = (ids: string) => ids.split(' ').map(C.card);

describe('Coinche: the bidding', () => {
  it('higher each time; three passes end it; four passes: a new deal', () => {
    const g = C.newGame(['a', 'b', 'c', 'd']);
    expect(g.turn).toBe('a');
    expect(C.bid(g, 'a', { kind: 'bid', value: 90, suit: 'S' })).toBe(true);
    expect(C.bid(g, 'b', { kind: 'bid', value: 90, suit: 'H' })).toBe(false);
    expect(C.bid(g, 'b', { kind: 'bid', value: 100, suit: 'H' })).toBe(true);
    for (const s of ['c', 'd', 'a']) C.bid(g, s, { kind: 'pass' });
    expect(g.phase).toBe('play');
    expect(g.contract).toMatchObject({ by: 'b', value: 100, suit: 'H', mult: 1 });
    expect(g.turn).toBe('a'); // the seat after the dealer (on his right) leads
    const h = C.newGame(['a', 'b', 'c', 'd']);
    for (const s of ['a', 'b', 'c', 'd']) C.bid(h, s, { kind: 'pass' });
    expect([h.phase, h.note]).toEqual(['done', 'Tout le monde a passé : nouvelle donne.']);
  });

  it('a coinche by an opponent ends the bidding; the bidders may surcoinche; no coinche on a partner or a capot', () => {
    const g = C.newGame(['a', 'b', 'c', 'd']);
    C.bid(g, 'a', { kind: 'bid', value: 120, suit: 'S' });
    expect(C.options(g, 'b')!.coinche).toBe(true);
    C.bid(g, 'b', { kind: 'pass' });
    expect(C.options(g, 'c')!.coinche).toBe(false); // his partner's bid
    C.bid(g, 'c', { kind: 'pass' });
    C.bid(g, 'd', { kind: 'coinche' });
    expect([g.contract!.mult, g.turn]).toEqual([2, 'a']);
    expect(C.bid(g, 'a', { kind: 'bid', value: 130, suit: 'S' })).toBe(false);
    C.bid(g, 'a', { kind: 'pass' });
    expect(g.turn).toBe('c');
    C.bid(g, 'c', { kind: 'surcoinche' });
    expect([g.phase, g.contract!.mult]).toEqual(['play', 4]);
    const h = C.newGame(['a', 'b', 'c', 'd']);
    C.bid(h, 'a', { kind: 'bid', value: C.CAPOT, suit: 'H' });
    expect(h.phase).toBe('play');
  });
});

describe('Coinche: the hand', () => {
  it('sorted with the trump first, by its order (Valet, 9, As, 10…), then the colours alternating', () => {
    expect(C.sortHand(cs('S7 H14 H11 C10 D13 H9 S14 H7'), 'H').map(x => x.id)).toEqual([
      'H11',
      'H9',
      'H14',
      'H7',
      'S14',
      'S7',
      'D13',
      'C10',
    ]);
    expect(C.suitOrder('C')).toEqual(['C', 'H', 'S', 'D']);
  });
});

describe('Coinche: the classic deal', () => {
  it('the tricks gathered, cut, dealt 3-2-3: every card once, 8 each; after four passes, the hands thrown in', () => {
    const g = C.newGame(['a', 'b', 'c', 'd']);
    C.bid(g, 'a', { kind: 'bid', value: 80, suit: 'S' });
    for (const s of ['b', 'c', 'd']) C.bid(g, s, { kind: 'pass' });
    for (let k = 0; k < 40 && g.phase === 'play'; k++) C.play(g, g.turn!, C.legal(g, g.turn!)[0]!);
    C.dealHand(g, true, 'classic');
    const all = g.seats.flatMap(s => g.hands[s]!.map(x => x.id));
    expect([g.seats.map(s => g.hands[s]!.length), new Set(all).size]).toEqual([[8, 8, 8, 8], 32]);
    for (const s of ['a', 'b', 'c', 'd']) C.bid(g, s, { kind: 'pass' });
    C.dealHand(g, true, 'classic');
    expect(new Set(g.seats.flatMap(s => g.hands[s]!.map(x => x.id))).size).toBe(32);
  });
});
