// The list's rules (openspec: add-proposals-app, « Ordre des propositions », « Propositions en direct »): a page, a page
// of more without doubles, a new one on top or at the head of the unrated, a rating or an edit in place, a removal.
import type { ProposalCardView, ProposalRating } from '@slopesque/shared';
import { expect, test } from 'vitest';
import { applyEvent, firstPage, nextPage, rateLocal, setRating } from './list';

const rating = (mine: number | null, count = 3): ProposalRating => ({
  count,
  mine,
  others: mine === null ? null : 6,
  othersCount: mine === null ? null : count - 1,
});
const card = (id: number, mine: number | null = null): ProposalCardView => ({
  id,
  author: 'lea',
  at: id * 1000,
  editedAt: null,
  title: `P${id}`,
  card: [],
  thumb: null,
  pictures: {},
  mentions: [],
  rating: rating(mine),
});
const ids = (s: { items: ProposalCardView[] }) => s.items.map(c => c.id);

test('« Par couronnes »: the rated come first, the intertitle stands after them', () => {
  const s = firstPage('crowns', [card(5, 8), card(3, 6), card(9), card(7)], false);
  expect(s.split).toBe(2);
  expect(firstPage('date', [card(5, 8), card(9)], false).split).toBe(0);
});

test('the next page: no card twice, the rated counted once', () => {
  const s = nextPage(firstPage('date', [card(9), card(8)], true), 'date', [card(8), card(7)], false);
  expect(ids(s)).toEqual([9, 8, 7]);
  expect(s.more).toBe(false);
  const c = nextPage(firstPage('crowns', [card(5, 8)], true), 'crowns', [card(4, 7), card(9)], false);
  expect(c.split).toBe(2);
});

test('a new one comes on top; in « Par couronnes », at the head of the unrated', () => {
  const date = applyEvent(firstPage('date', [card(2), card(1)], false), 'date', { type: 'added', card: card(3) });
  expect(ids(date)).toEqual([3, 2, 1]);
  const crowns = firstPage('crowns', [card(5, 8), card(9), card(7)], false);
  const added = applyEvent(crowns, 'crowns', { type: 'added', card: card(10) });
  expect(ids(added)).toEqual([5, 10, 9, 7]);
  expect(added.split).toBe(1);
  expect(ids(applyEvent(added, 'crowns', { type: 'added', card: card(10) }))).toEqual([5, 10, 9, 7]); // seen twice
});

test('a rating or an edit changes the card where it stands; a removal takes it away', () => {
  const s = firstPage('crowns', [card(5, 8), card(3, 6), card(9)], false);
  const rated = applyEvent(s, 'crowns', { type: 'rated', id: 9, rating: rating(4) });
  expect(ids(rated)).toEqual([5, 3, 9]); // 9 stays under the intertitle, rated
  expect(rated.items[2]!.rating.mine).toBe(4);
  expect(rated.split).toBe(2);
  const edited = applyEvent(s, 'crowns', { type: 'edited', card: { ...card(3, 6), title: 'Autre' } });
  expect(edited.items[1]!.title).toBe('Autre');
  expect(ids(applyEvent(s, 'crowns', { type: 'edited', card: card(77) }))).toEqual([5, 3, 9]); // not held: not added
  const removed = applyEvent(s, 'crowns', { type: 'removed', id: 5 });
  expect(ids(removed)).toEqual([3, 9]);
  expect(removed.split).toBe(1);
  expect(applyEvent(s, 'crowns', { type: 'removed', id: 99 })).toBe(s);
});

test('my rating shows at once, the server’s answer brings the average', () => {
  const s = firstPage('date', [card(1)], false);
  const local = rateLocal(s, 1, 7);
  expect(local.items[0]!.rating).toMatchObject({ mine: 7, count: 4, others: null });
  expect(rateLocal(local, 1, 9).items[0]!.rating.count).toBe(4); // changing it does not count again
  expect(setRating(local, 1, rating(7)).items[0]!.rating.others).toBe(6);
});
