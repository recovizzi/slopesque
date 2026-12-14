// The book's own files the studio shows outside a page (openspec add-book-app, book-app « Couvertures, tranche et
// gardes », « Polices du livre »): an endpaper's picture, an imported font — read from the store once, shown by an
// object URL (let go when the studio closes), and a new one kept as a file of the book. Followed by the views
// (`useAssetUrl`): an address comes once its file is read.
import { useSyncExternalStore } from 'react';
import type { BookStore } from '../storage';

export interface BookAssets {
  /** The file kept (its id), null when it could not be. */
  put(file: Blob): Promise<string | null>;
  /** Its address once read (null: not yet, or no such file); asked to be read. */
  url(id: string): string | null;
  /** The address of a file not kept yet (a picture just put in a text), let go with the others. */
  hold(blob: Blob): string;
  /** Its file (null: none). */
  blob(id: string): Promise<Blob | null>;
  subscribe(listener: () => void): () => void;
  /** A count that changes when an address comes. */
  version(): number;
  release(): void;
}

export function bookAssets(store: BookStore, bookId: string): BookAssets {
  const urls = new Map<string, string | null>();
  const listeners = new Set<() => void>();
  const held: string[] = [];
  let version = 0;
  const told = () => {
    version++;
    for (const l of listeners) l();
  };
  return {
    put: async file => {
      try {
        const id = await store.putAsset(bookId, file);
        if (!urls.get(id)) urls.set(id, URL.createObjectURL(file));
        told();
        return id;
      } catch {
        return null;
      }
    },
    url: id => {
      if (urls.has(id)) return urls.get(id) ?? null;
      urls.set(id, null);
      void store.asset(bookId, id).then(b => {
        if (!b) return;
        urls.set(id, URL.createObjectURL(b));
        told();
      });
      return null;
    },
    blob: id => store.asset(bookId, id),
    hold: blob => {
      const url = URL.createObjectURL(blob);
      held.push(url);
      return url;
    },
    subscribe: l => {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
    version: () => version,
    release: () => {
      for (const u of [...urls.values(), ...held]) if (u) URL.revokeObjectURL(u);
      urls.clear();
      held.length = 0;
    },
  };
}

/** Re-renders when one of the book's addresses comes. */
export const useAssetsVersion = (a: BookAssets) => useSyncExternalStore(a.subscribe, a.version);
