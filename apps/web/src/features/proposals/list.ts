// The list's pure rules (openspec: add-proposals-app, « Ordre des propositions », « Propositions en direct »): the cards
// held in the order the server gave, and what a page or a live event does to them. A card never moves under the
// pointer: a rating or an edit changes it in place; a new one comes on top (« Par date »), or at the head of the
// unrated ones (« Par couronnes »: `split` is where the rated ones end, so the intertitle stays where it was); the
// order is recomputed by the server when the sort changes or the app is opened again.
import type { ProposalCardView, ProposalEvent, ProposalRating } from '@slopesque/shared';

export type Sort = 'date' | 'crowns';

export interface ListState {
  /** The cards held, in the order of the sort they were loaded in. */
  items: ProposalCardView[];
  /** « Par couronnes »: how many of `items` come before « Pas encore notées par toi » (0 in « Par date »). */
  split: number;
  /** Older ones wait on the server. */
  more: boolean;
  /** How many propositions the room has (the server's count, then followed by the live events). */
  total: number;
}

const ratedCount = (cards: readonly ProposalCardView[]) => cards.filter(c => c.rating.mine !== null).length;

/** A page as the server answers it. */
export interface Page {
  items: ProposalCardView[];
  more: boolean;
  total: number;
}

/** The first page, as the server gave it. */
export const firstPage = (sort: Sort, { items, more, total }: Page): ListState => ({
  items,
  split: sort === 'crowns' ? ratedCount(items) : 0,
  more,
  total,
});

/** The next page after the cards held (`after` asked: how many were held); a card seen twice (the list moved since)
 *  is kept once. */
export function nextPage(s: ListState, sort: Sort, { items, more, total }: Page): ListState {
  const held = new Set(s.items.map(c => c.id)),
    fresh = items.filter(c => !held.has(c.id));
  return {
    items: [...s.items, ...fresh],
    split: sort === 'crowns' ? s.split + ratedCount(fresh) : 0,
    more,
    total,
  };
}

/** A card changed in place. */
const change = (s: ListState, id: number, f: (c: ProposalCardView) => ProposalCardView): ListState =>
  s.items.some(c => c.id === id) ? { ...s, items: s.items.map(c => (c.id === id ? f(c) : c)) } : s;

/** My rating shown at once (the server's answer then brings the others' average). */
export const rateLocal = (s: ListState, id: number, mine: number): ListState =>
  change(s, id, c => ({
    ...c,
    rating: { ...c.rating, mine, count: c.rating.mine === null ? c.rating.count + 1 : c.rating.count },
  }));

/** A rating as the server says it. */
export const setRating = (s: ListState, id: number, rating: ProposalRating): ListState =>
  change(s, id, c => ({ ...c, rating }));

/** What a live event does to the cards held, and to the room's count (a new one: one more, unless already held — the
 *  page that brought it counted it; a removal: one less, held or not). */
export function applyEvent(s: ListState, sort: Sort, e: ProposalEvent): ListState {
  switch (e.type) {
    case 'added': {
      if (s.items.some(c => c.id === e.card.id)) return change(s, e.card.id, () => e.card);
      const at = sort === 'crowns' ? s.split : 0;
      return { ...s, items: [...s.items.slice(0, at), e.card, ...s.items.slice(at)], total: s.total + 1 };
    }
    case 'edited':
      return change(s, e.card.id, () => e.card);
    case 'removed': {
      const at = s.items.findIndex(c => c.id === e.id),
        total = Math.max(0, s.total - 1);
      if (at < 0) return { ...s, total };
      const items = s.items.filter(c => c.id !== e.id);
      return { ...s, items, split: at < s.split ? s.split - 1 : s.split, total };
    }
    case 'rated':
      return setRating(s, e.id, e.rating);
  }
}
