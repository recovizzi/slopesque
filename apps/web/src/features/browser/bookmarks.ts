// The Navigateur's bookmarks (openspec: add-browser-app, « Mémoire du Navigateur »): kept on the device per server and
// account, apart from the app's memory — closing the app, by hand or after a week without foreground, frees that memory
// but never them.
import { useSyncExternalStore } from 'react';
import { scopedLocal } from '../../lib/scoped-store';
import { useAppsScope } from '../apps/api';

export const MAX_BOOKMARKS = 50;
/** The storage key's start: `slp-bookmarks:<scope>`, a list of addresses. */
const KEY = 'slp-bookmarks:';
const store = scopedLocal(
  KEY,
  (v): readonly string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []),
  { needsScope: true },
);

export function useBookmarks(): [readonly string[], (next: (old: readonly string[]) => readonly string[]) => void] {
  const scope = useAppsScope();
  const list = useSyncExternalStore(store.subscribe, () => store.read(scope));
  const set = (next: (old: readonly string[]) => readonly string[]) => store.save(scope, next(store.read(scope)));
  return [list, set];
}

/** Forgets what was read (tests: the device storage was reset). */
export const resetBookmarks = () => store.reset();
