// What the Tarot announces between two views of the same deal.
import { describe, expect, test } from 'vitest';
import { sameTarotDeal, tarotNews } from './news';

const view = (o: object) =>
  ({ deal: 1, startedAt: 5, taker: null, bid: null, called: null, chelem: null, handfuls: {}, ...o }) as never;
const K = { id: 'HR', s: 'H', r: 14 };

describe('the Tarot’s announcements', () => {
  test('nothing new: nothing said', () =>
    expect(tarotNews(view({}), view({}))).toEqual({ take: null, call: null, handfuls: [], chelem: null }));
  test('the take, the called card, a poignée, a chelem: each once', () => {
    const b = view({ taker: 'a', bid: 'garde', called: K, chelem: 'a', handfuls: { c: { level: 1, cards: [] } } });
    expect(tarotNews(view({}), b)).toEqual({
      take: { seat: 'a', bid: 'garde' },
      call: { taker: 'a', card: K },
      handfuls: [{ seat: 'c', level: 1, cards: [] }],
      chelem: 'a',
    });
    expect(tarotNews(b, b)).toEqual({ take: null, call: null, handfuls: [], chelem: null });
  });
  test('the same deal: its number and its start', () => {
    expect(sameTarotDeal(view({}), view({}))).toBe(true);
    expect(sameTarotDeal(view({}), view({ deal: 2 }))).toBe(false);
    expect(sameTarotDeal(view({}), view({ startedAt: 6 }))).toBe(false);
  });
});
