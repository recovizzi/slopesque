// The Excuse in the count (openspec card-games, Tarot, FFT): kept by its camp, which gives the trick's winners a
// half-point card in exchange; played to the last trick (outside a chelem), it changes camp — whoever wins the trick.
// Two deals that the count said made (« Tu gagnes ta Garde ») while the taker had fallen (CARTES-001).
import { describe, expect, it } from 'vitest';
import { Tarot as T } from './index.js';

const card = (id: string): T.TCard => T.deck().find(c => c.id === id)!;
const cards = (ids: string) => ids.split(' ').map(card);

/** A Garde by a, brought to its last trick (`hands`): `camp` the cards in the taker's pile so far, `before` some
 *  earlier tricks as played (with their winner), the other earlier tricks taken by `filler`; every other card in the
 *  defender c's pile (or, `filler` a, in the taker's: a chelem so far). */
function lastTrick(
  seats: string[],
  hands: Record<string, string>,
  camp: string,
  before: { w: string; plays: [string, string][] }[] = [],
  filler = 'c',
) {
  const t = T.deal(seats, null),
    used = new Set([...Object.values(hands), camp].flatMap(s => s.split(' ')));
  Object.assign(t, {
    phase: 'play',
    taker: 'a',
    bid: 'garde',
    turn: 'a',
    bids: Object.fromEntries(seats.map(s => [s, s === 'a' ? 'garde' : 'pass'])),
    ecart: [],
    started: [...seats],
  });
  t.hands = Object.fromEntries(seats.map(id => [id, cards(hands[id]!)]));
  t.won = Object.fromEntries(seats.map(id => [id, [] as T.TCard[]]));
  t.tricks = Object.fromEntries(seats.map(id => [id, [] as T.TPlay[][]]));
  t.won.a = cards(camp);
  t.won[filler === 'a' ? 'a' : 'c']!.push(...T.deck().filter(c => !used.has(c.id)));
  for (const { w, plays } of before) {
    t.tricks[w]!.push(plays.map(([by, id]) => ({ by, card: card(id) })));
    t.winners.push(w);
  }
  while (t.winners.length < (seats.length === 5 ? 14 : 17)) {
    t.tricks[filler]!.push([]);
    t.winners.push(filler);
  }
  return t;
}
const playLast = (t: T.Tarot) => {
  for (let k = 0; k < t.seats.length; k++) expect(T.play(t, t.turn!, t.hands[t.turn!]![0]!)).toBe(true);
  return t.result!;
};

describe('Tarot: the Excuse in the count', () => {
  // a's camp: the 21, three Kings, the four Queens, a Cavalier (34,5) and the Excuse (4,5); the last trick (2)
  const CAMP = 'T21 H14 D14 C14 S13 H13 D13 C13 S12 EX';
  const LEAD_EX = {
    w: 'b',
    plays: [
      ['a', 'EX'],
      ['b', 'S14'],
      ['c', 'S2'],
      ['d', 'S3'],
    ] as [string, string][],
  };

  it('at 4, the Excuse led into a trick the defence takes: a half-point card to them — 40,5 for 41, the Garde falls', () => {
    const t = lastTrick(['a', 'b', 'c', 'd'], { a: 'T2', b: 'S4', c: 'S5', d: 'S6' }, CAMP, [LEAD_EX]);
    const r = playLast(t);
    expect(T.points(t.won.a!)).toBe(41); // the cards in the taker's pile: the Excuse kept
    expect([r.bouts, r.need, r.made, r.won]).toEqual([2, 41, 40.5, false]); // the half point given in exchange
    expect(T.scoreSteps(r).gap).toBe(1); // half a point short: lost by one point
  });

  it('the Excuse played into a trick of its own camp: no exchange', () => {
    const own = {
      w: 'a',
      plays: [
        ['b', 'S2'],
        ['c', 'S3'],
        ['d', 'S4'],
        ['a', 'EX'],
      ] as [string, string][],
    };
    const t = lastTrick(['a', 'b', 'c', 'd'], { a: 'T2', b: 'S5', c: 'S6', d: 'S7' }, CAMP, [own]);
    expect(playLast(t).made).toBe(T.points(t.won.a!));
  });

  it('at 5, the taker plays the Excuse to the last trick his partner takes: it changes camp — the Garde falls', () => {
    // a takes (Garde) with the 21 and the Excuse, b is his partner (the King of spades called); their camp has 32
    const t = lastTrick(
      ['a', 'b', 'c', 'd', 'e'],
      { a: 'EX', b: 'S14', c: 'S2', d: 'S3', e: 'S4' },
      'T21 H14 D14 C14 S13 H13 D13 C13',
    );
    Object.assign(t, { called: card('S14'), partner: 'b' });
    const r = playLast(t);
    expect(t.winners.at(-1)).toBe('b');
    expect(r.partner).toBe('b');
    expect([r.bouts, r.need, r.made, r.won]).toEqual([1, 51, 38, false]); // not 2 bouts, 42,5 for 41: « rempli »
    expect(T.scoreSteps(r).gap).toBe(13);
  });

  it('at 4, a defender plays the Excuse to the last trick another defender takes: it goes to the taker', () => {
    const t = lastTrick(['a', 'b', 'c', 'd'], { a: 'S3', b: 'EX', c: 'S10', d: 'S2' }, 'T21');
    const r = playLast(t);
    expect(t.winners.at(-1)).toBe('c');
    expect(t.won.a!.map(c => c.id)).toContain('EX');
    expect(r.bouts).toBe(2);
  });

  it('a chelem: the Excuse led to the last trick by the camp that took all the others stays and wins it', () => {
    const t = lastTrick(['a', 'b', 'c', 'd'], { a: 'EX', b: 'S2', c: 'H2', d: 'C2' }, 'T21', [], 'a');
    const r = playLast(t);
    expect(t.winners.at(-1)).toBe('a');
    expect(t.won.a!.map(c => c.id)).toContain('EX');
    expect([r.won, r.chelem]).toEqual([true, 200]);
  });
});
