// The Navigateur's bookmarks (openspec: add-browser-app, « Mémoire du Navigateur »): kept on the device per server and
// account, apart from the app's memory — closing the app, by hand or after a week without foreground, frees that memory
// but never them. Those still in the app's memory (an earlier version) are moved once.
import { useSyncExternalStore } from 'react';
import { hasBookmarks, loadBookmarks, memoryKey, readMemory, saveBookmarks } from '../../lib/app-memory';
import { useApps } from '../apps/store';

export const MAX_BOOKMARKS = 50;
const APP = 'web';
const cache = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

function read(scope: string): readonly string[] {
  let list = cache.get(scope);
  if (!list) {
    list = loadBookmarks(scope);
    if (scope && !hasBookmarks(scope)) {
      const old = readMemory(memoryKey(scope, APP, null, 'bookmarks')); // moved once
      if (Array.isArray(old)) {
        list = old.filter((x): x is string => typeof x === 'string').slice(0, MAX_BOOKMARKS);
        saveBookmarks(scope, list);
      }
    }
    cache.set(scope, list);
  }
  return list;
}

export function useBookmarks(): [readonly string[], (next: (old: readonly string[]) => readonly string[]) => void] {
  const scope = useApps(s => s.scope);
  const list = useSyncExternalStore(
    l => (listeners.add(l), () => void listeners.delete(l)),
    () => read(scope),
  );
  const set = (next: (old: readonly string[]) => readonly string[]) => {
    const value = next(read(scope));
    cache.set(scope, value);
    if (scope) saveBookmarks(scope, value);
    listeners.forEach(l => l());
  };
  return [list, set];
}

/** Forgets what was read (tests: the device storage was reset). */
export const resetBookmarks = () => cache.clear();
