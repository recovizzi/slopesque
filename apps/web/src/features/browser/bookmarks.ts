// The Navigateur's bookmarks (openspec: add-browser-app, « Mémoire du Navigateur »): kept on the device per server and
// account, apart from the app's memory — closing the app, by hand or after a week without foreground, frees that memory
// but never them.
import { useSyncExternalStore } from 'react';
import { useAppsScope } from '../apps/api';

export const MAX_BOOKMARKS = 50;
/** The storage key's start: `slp-bookmarks:<scope>`, a list of addresses. */
const KEY = 'slp-bookmarks:';
const cache = new Map<string, readonly string[]>();
const listeners = new Set<() => void>();

/** The bookmarks kept for `scope` (a list of addresses; none or broken: []). */
function load(scope: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY + scope) ?? 'null');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function save(scope: string, list: readonly string[]) {
  try {
    localStorage.setItem(KEY + scope, JSON.stringify(list));
  } catch {
    /* full or refused: kept in memory only */
  }
}

function read(scope: string): readonly string[] {
  let list = cache.get(scope);
  if (!list) {
    list = load(scope);
    cache.set(scope, list);
  }
  return list;
}

export function useBookmarks(): [readonly string[], (next: (old: readonly string[]) => readonly string[]) => void] {
  const scope = useAppsScope();
  const list = useSyncExternalStore(
    l => (listeners.add(l), () => void listeners.delete(l)),
    () => read(scope),
  );
  const set = (next: (old: readonly string[]) => readonly string[]) => {
    const value = next(read(scope));
    cache.set(scope, value);
    if (scope) save(scope, value);
    listeners.forEach(l => l());
  };
  return [list, set];
}

/** Forgets what was read (tests: the device storage was reset). */
export const resetBookmarks = () => cache.clear();
