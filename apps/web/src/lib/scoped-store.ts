// A value kept on the device per scope (a server and an account), in `localStorage` under `<key><scope>`: read once
// then held in memory, written through, its changes told to its subscribers (a view follows it with
// `useSyncExternalStore(store.subscribe, () => store.read(scope))`). What is stored is what
// `parse` accepts: it receives whatever was parsed (or null: nothing, unreadable) and returns the value or its default.
export interface ScopedStore<T> {
  /** What the device holds for `scope`, read again each time (not the cached value). */
  load(scope: string): T;
  /** The value of `scope`, read from the device the first time. */
  read(scope: string): T;
  /** The value changed for `scope`, kept (in memory only when the device refuses), the views told. */
  save(scope: string, value: T): void;
  /** Calls `listener` at each change (of any scope); returns what stops it. */
  subscribe(listener: () => void): () => void;
  /** Forgets what was read (tests: the device storage was reset). */
  reset(): void;
}

/** `needsScope`: an empty scope (no account yet) is kept in memory only, never written. */
export function scopedLocal<T>(
  key: string,
  parse: (raw: unknown) => T,
  o: { needsScope?: boolean } = {},
): ScopedStore<T> {
  const cache = new Map<string, T>();
  const listeners = new Set<() => void>();
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };
  const load = (scope: string): T => {
    try {
      return parse(JSON.parse(localStorage.getItem(key + scope) ?? 'null'));
    } catch {
      return parse(null);
    }
  };
  const read = (scope: string): T => {
    if (!cache.has(scope)) cache.set(scope, load(scope));
    return cache.get(scope) as T;
  };
  return {
    load,
    read,
    save(scope, value) {
      cache.set(scope, value);
      if (scope || !o.needsScope) {
        try {
          localStorage.setItem(key + scope, JSON.stringify(value));
        } catch {
          /* full or refused: kept in memory for the panel's life */
        }
      }
      listeners.forEach(l => l());
    },
    subscribe,
    reset: () => cache.clear(),
  };
}
