// The Propositions list as the app and its reader share it (openspec: add-proposals-app): the room's cards in the
// sort chosen, loaded a page at a time (`proposal:list`: `after` is how many cards of that order are held), changed by
// the room's live events (list.ts) and by my own ratings. One list at a time: a room's, loaded again when the room,
// the sort or the connection changes (`load`). Pure rules: list.ts.
import { create } from 'zustand';
import type { ProposalEvent, ProposalRating } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { applyEvent, firstPage, nextPage, rateLocal, setRating, type ListState, type Sort } from './list';

interface State {
  /** The room the list is of (null: none loaded). */
  room: string | null;
  sort: Sort;
  /** null until the first page came. */
  list: ListState | null;
  /** The next page is coming. */
  paging: boolean;
  /** The first page could not be loaded: why. */
  failed: string | null;
  /** The first page (again): the room's, in this sort. */
  load(room: string, sort: Sort): Promise<void>;
  /** The page after the cards held. */
  older(): Promise<void>;
  apply(e: ProposalEvent): void;
  /** My rating: shown at once, sent, and the server's answer (the others' average from now on) shown; a refusal puts
   *  the old one back and says why (null). */
  rate(id: number, value: number): Promise<ProposalRating | null>;
  /** A rating the server said elsewhere (the reader's `proposal:get`). */
  setRating(id: number, rating: ProposalRating): void;
  reset(): void;
}

let turn = 0; // the latest load asked: an older answer is dropped

export const useProposals = create<State>((set, get) => ({
  room: null,
  sort: 'date',
  list: null,
  paging: false,
  failed: null,
  async load(room, sort) {
    const mine = ++turn;
    set({ room, sort, list: get().room === room ? get().list : null, failed: null, paging: false });
    const r = await request('proposal:list', { sort, after: null });
    if (mine !== turn) return;
    if (!r.ok) return set({ failed: r.error });
    set({ list: firstPage(sort, r.value.items, r.value.more) });
  },
  async older() {
    const { list, sort, room, paging } = get();
    if (!list?.more || paging || !list.items.length) return;
    const mine = turn;
    set({ paging: true });
    const r = await request('proposal:list', { sort, after: list.items.length });
    if (mine !== turn || get().room !== room) return;
    const now = get().list;
    set({ paging: false });
    if (!r.ok) return useStore.getState().fail(r.error);
    if (now) set({ list: nextPage(now, sort, r.value.items, r.value.more) });
  },
  apply(e) {
    const { list, sort } = get();
    if (list) set({ list: applyEvent(list, sort, e) });
  },
  async rate(id, value) {
    const before = get().list?.items.find(c => c.id === id)?.rating;
    const { list } = get();
    if (list) set({ list: rateLocal(list, id, value) });
    const r = await request('proposal:rate', { id, value });
    const now = get().list;
    if (r.ok) {
      if (now) set({ list: setRating(now, id, r.value) });
      return r.value;
    }
    if (now && before) set({ list: setRating(now, id, before) });
    useStore.getState().fail(r.error);
    return null;
  },
  setRating(id, rating) {
    const { list } = get();
    if (list) set({ list: setRating(list, id, rating) });
  },
  reset: () => {
    turn++;
    set({ room: null, list: null, paging: false, failed: null });
  },
}));
