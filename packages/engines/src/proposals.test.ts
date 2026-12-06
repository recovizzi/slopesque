import { describe, expect, it } from 'vitest';
import { Proposals as P } from './index.js';

const v = (who: string, value: number) => ({ who, value });
const card = (id: number, at: number, rating: P.Rating): P.OrderedCard => ({ id, at, rating });

describe('isRatingValue', () => {
  it('is a whole number from 0 to 10', () => {
    for (const ok of [0, 1, 5, 10]) expect(P.isRatingValue(ok)).toBe(true);
    for (const no of [-1, 11, 0.5, 4.5, NaN, Infinity, '5', null, undefined]) expect(P.isRatingValue(no)).toBe(false);
  });
});

describe('ratingOf (rule 4)', () => {
  it('nobody rated: a count of 0 and nothing else', () => {
    expect(P.ratingOf([], 'me')).toEqual({ count: 0, mine: null, others: null, othersCount: null });
  });
  it("hides the others' average and number until I rated, the count stays", () => {
    const r = P.ratingOf([v('a', 8), v('b', 9)], 'me');
    expect(r).toEqual({ count: 2, mine: null, others: null, othersCount: null });
  });
  it('shows my rating and the average of the others once I rated', () => {
    expect(P.ratingOf([v('a', 8), v('b', 5), v('me', 3)], 'me')).toEqual({
      count: 3,
      mine: 3,
      others: 6.5,
      othersCount: 2,
    });
  });
  it('my rating alone: no average of others, 0 others', () => {
    expect(P.ratingOf([v('me', 0)], 'me')).toEqual({ count: 1, mine: 0, others: null, othersCount: 0 });
  });
  it('the author is a player like another: hidden until he rated his own', () => {
    expect(P.ratingOf([v('a', 7)], 'author')).toEqual({ count: 1, mine: null, others: null, othersCount: null });
    expect(P.ratingOf([v('a', 7), v('author', 9)], 'author')).toEqual({
      count: 2,
      mine: 9,
      others: 7,
      othersCount: 1,
    });
  });
  it('changing my rating changes mine and leaves the others as they were', () => {
    const others = [v('a', 4), v('b', 6)];
    const before = P.ratingOf([...others, v('me', 2)], 'me');
    const after = P.ratingOf([...others, v('me', 10)], 'me');
    expect([before.mine, after.mine]).toEqual([2, 10]);
    expect([after.others, after.othersCount, after.count]).toEqual([before.others, before.othersCount, before.count]);
  });
});

describe('averageOf', () => {
  it('averages every value, null with none', () => {
    expect(P.averageOf([])).toBeNull();
    expect(P.averageOf([v('a', 8), v('b', 5), v('c', 3)])).toBeCloseTo(16 / 3, 10);
    expect(P.averageOf([v('a', 0)])).toBe(0);
  });
});

describe('orders', () => {
  const none = (count: number): P.Rating => ({ count, mine: null, others: null, othersCount: null });
  const mine = (mineV: number, others: number[]): P.Rating =>
    P.ratingOf([...others.map((o, i) => v(`o${i}`, o)), v('me', mineV)], 'me');

  it('« Par date »: the most recent first, a tie by the latest id', () => {
    const cards = [card(1, 100, none(0)), card(3, 300, none(2)), card(2, 300, none(1))];
    expect(P.dateOrder(cards).map(c => c.id)).toEqual([3, 2, 1]);
  });
  it('« Par couronnes »: mine by average of all, then the unrated by date; a hidden average never orders', () => {
    // the spec's scenario: A (average 8) and B (6) rated by me, C (9, hidden) not
    const a = card(1, 100, mine(8, [8])),
      b = card(2, 200, mine(6, [6])),
      c = card(3, 300, none(5));
    const { rated, unrated } = P.crownsOrder([c, b, a]);
    expect(rated.map(x => x.id)).toEqual([1, 2]);
    expect(unrated.map(x => x.id)).toEqual([3]);
  });
  it('averages all the ratings, mine included, not only the others', () => {
    // x: mine 10, others 2 -> 6; y: mine 0, others 8 -> 4 although its others are higher
    const x = card(1, 100, mine(10, [2])),
      y = card(2, 100, mine(0, [8]));
    expect(P.crownsOrder([y, x]).rated.map(r => r.id)).toEqual([1, 2]);
  });
  it('ties: more ratings, then the more recent', () => {
    const few = card(1, 500, mine(6, [6])),
      many = card(2, 100, mine(6, [6, 6])),
      newer = card(3, 900, mine(6, [6, 6]));
    expect(P.crownsOrder([few, many, newer]).rated.map(r => r.id)).toEqual([3, 2, 1]);
  });
  it('the unrated are by date whatever their count', () => {
    const { unrated } = P.crownsOrder([card(1, 100, none(9)), card(2, 200, none(0)), card(3, 150, none(3))]);
    expect(unrated.map(c => c.id)).toEqual([2, 3, 1]);
  });
  it('does not change its input', () => {
    const cards = [card(1, 1, none(0)), card(2, 2, none(0))];
    P.dateOrder(cards);
    P.crownsOrder(cards);
    expect(cards.map(c => c.id)).toEqual([1, 2]);
  });
});
