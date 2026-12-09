// What the queue's common flights read between two views: the cards just played, a trick just taken.
import { describe, expect, test } from 'vitest';
import type { CardFlights } from './game';
import { newPlays, trickPlays, trickTaken } from './steps';

const card = (id: string) => ({ id });
const play = (by: string, id: string) => ({ by, card: card(id) });

describe('the common flights', () => {
  type G = { deal: number; lastTrick: ReturnType<typeof play>[]; trick: ReturnType<typeof play>[] };
  const f: CardFlights<'tarot'> = {
    sameDeal: (a, b) => a.deal === b.deal,
    plays: g => trickPlays(g),
  };
  const g = (deal: number, lastTrick: G['lastTrick'], trick: G['trick']) => ({ deal, lastTrick, trick }) as never;
  test('the plays new since the last view, in their order', () => {
    const a = g(1, [], [play('a', 'S1')]),
      b = g(1, [], [play('a', 'S1'), play('b', 'S2'), play('c', 'S3')]);
    expect(newPlays(a, b, f)).toEqual([
      { by: 'b', cards: [card('S2')] },
      { by: 'c', cards: [card('S3')] },
    ]);
  });
  test('a trick completed: its last card new, the trick taken last counted', () => {
    const a = g(1, [], [play('a', 'S1'), play('b', 'S2')]),
      b = g(1, [play('a', 'S1'), play('b', 'S2'), play('c', 'S3')], []);
    expect(newPlays(a, b, f)).toEqual([{ by: 'c', cards: [card('S3')] }]);
  });
  test('another deal: nothing flies', () => {
    expect(newPlays(g(1, [], []), g(2, [], [play('a', 'S1')]), f)).toEqual([]);
  });
});

describe('a trick taken', () => {
  const t = (last: string | null, trick: string[], winner: string | null = 'b') => ({
    lastTrick: last ? [play('a', last)] : [],
    trick: trick.map(id => play('a', id)),
    lastWinner: winner,
  });
  test('the table empty, a last trick the view before did not have: its winner', () =>
    expect(trickTaken(t(null, ['S1']), t('S1', []))).toBe('b'));
  test('the same last trick, or a trick under way: none', () => {
    expect(trickTaken(t('S1', []), t('S1', []))).toBeNull();
    expect(trickTaken(t('S1', []), t('S1', ['S2']))).toBeNull();
    expect(trickTaken(t(null, []), t(null, []))).toBeNull();
  });
});
