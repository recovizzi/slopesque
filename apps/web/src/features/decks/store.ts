// My creations as the Paquets de cartes app shows them (openspec: add-decks-app): read from the server when the app
// opens (deck:list), each change sent and its answer put back in place; a refusal said by the panel's toast.
import { create } from 'zustand';
import type { DeckView, IntentArgs } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';

interface DecksStore {
  /** null: not read yet. */
  list: DeckView[] | null;
  error: string;
  load(): Promise<void>;
  put(d: DeckView): void;
  drop(id: string): void;
}

export const useDecks = create<DecksStore>((set, get) => ({
  list: null,
  error: '',
  async load() {
    const r = await request('deck:list');
    set(r.ok ? { list: r.value, error: '' } : { error: r.error });
  },
  put(d) {
    const list = get().list ?? [];
    set({ list: list.some(x => x.id === d.id) ? list.map(x => (x.id === d.id ? d : x)) : [...list, d] });
  },
  drop(id) {
    set({ list: (get().list ?? []).filter(x => x.id !== id) });
  },
}));

type Changing =
  'deck:create' | 'deck:rename' | 'deck:set-card' | 'deck:swap' | 'deck:set-back' | 'deck:set-names' | 'deck:duplicate';

/** A change of a creation: its new state kept, or null (the refusal said). */
export async function change<N extends Changing>(name: N, ...args: IntentArgs<N>): Promise<DeckView | null> {
  const r = await request(name, ...args);
  if (!r.ok) {
    useStore.getState().fail(r.error);
    return null;
  }
  const d: DeckView = r.value;
  useDecks.getState().put(d);
  return d;
}

/** A creation deleted. */
export async function remove(id: string) {
  const r = await request('deck:remove', { id });
  if (!r.ok) return useStore.getState().fail(r.error);
  useDecks.getState().drop(id);
}
