// The Propositions' pure parts (openspec: add-proposals-app): the time written, the minutes left to edit (the
// author's alone), the words beside the crowns before and after my rating, the author's name.
import type { ProposalRating } from '@slopesque/shared';
import { expect, test } from 'vitest';
import { ago, authorName, countLabel, fmt10, editMinutesLeft, ownLeft, ratingNote } from './model';
import { member } from '../../testing/room';

const MIN = 60_000;
const NOW = new Date(2026, 11, 6, 15, 0, 0).getTime();
const rating = (r: Partial<ProposalRating>): ProposalRating => ({
  count: 0,
  mine: null,
  othersAverage: null,
  othersCount: null,
  ...r,
});

test('the time since, as the French write it', () => {
  expect(ago(NOW - 20_000, NOW)).toBe('à l’instant');
  expect(ago(NOW - 26 * MIN, NOW)).toBe('il y a 26 min');
  expect(ago(NOW - 3 * 60 * MIN, NOW)).toBe('il y a 3 h');
  expect(ago(NOW - 26 * 60 * MIN, NOW)).toBe('hier');
  expect(ago(NOW - 4 * 24 * 60 * MIN, NOW)).toBe('il y a 4 jours');
});

test('the minutes left to edit: 15 from the publication, rounded up, 0 once over', () => {
  expect(editMinutesLeft(NOW - 4 * MIN, NOW)).toBe(11);
  expect(editMinutesLeft(NOW - 14 * MIN - 30_000, NOW)).toBe(1);
  expect(editMinutesLeft(NOW - 15 * MIN, NOW)).toBe(0);
});

test('only the author has minutes left', () => {
  const card = { author: 'lea', at: NOW - 4 * MIN };
  expect(ownLeft(card, 'lea', NOW)).toBe(11);
  expect(ownLeft(card, 'max', NOW)).toBe(0);
  expect(ownLeft({ author: null, at: NOW }, '', NOW)).toBe(0); // a former player's: never mine
});

test('before my rating: how many gave theirs, never an average', () => {
  expect(ratingNote(rating({ count: 4 }))).toEqual({ lead: 'Ton envie ?', rest: '4 avis', asking: true });
  expect(ratingNote(rating({ count: 0 })).rest).toBe('sois le premier');
});

test('after my rating: mine and the others’ average and count', () => {
  const n = ratingNote(rating({ count: 6, mine: 7, othersAverage: 6.4, othersCount: 5 }));
  expect(n).toEqual({ lead: 'Toi : 7/10', rest: 'les autres : 6,4/10 · 5 avis', asking: false });
  expect(ratingNote(rating({ count: 1, mine: 0, othersAverage: null, othersCount: 0 })).rest).toBe('premier avis');
  expect(fmt10(8)).toBe('8');
});

test('the author’s name: « Toi », the member, or nobody (a former player)', () => {
  const members = new Map([['max', member({ id: 'max', name: 'Max' })]]);
  expect(authorName('lea', 'lea', members)).toBe('Toi');
  expect(authorName('max', 'lea', members)).toBe('Max');
  expect(authorName('gone', 'lea', members)).toBeNull();
  expect(authorName(null, 'lea', members)).toBeNull();
});

test('the count: « 1 proposition », « N propositions »', () => {
  expect(countLabel(0)).toBe('0 proposition');
  expect(countLabel(1)).toBe('1 proposition');
  expect(countLabel(27)).toBe('27 propositions');
});
