// The apps' memory as the views read it (api.ts, appSlot / useAppSlot): a cache over the device's storage (lib/app-memory.ts),
// read once per key, with its listeners — two components of an app read the same value, and an app closed forgets
// everything at once (store.ts).
import { clearMemory, memoryPrefix, readMemory, writeMemory } from '../../lib/app-memory';

/** No value kept under a key: the hook's initial value stands. */
export const MISSING: unique symbol = Symbol('missing');

const cache = new Map<string, unknown>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

export function subscribe(l: () => void) {
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** The value under `key` (MISSING: none), the same object until it changes. */
export function snapshot(key: string): unknown {
  if (!cache.has(key)) {
    const v = readMemory(key);
    cache.set(key, v === undefined ? MISSING : v);
  }
  return cache.get(key);
}

export function put(key: string, value: unknown) {
  cache.set(key, value);
  writeMemory(key, value);
  changed();
}

/** Everything `app` kept for `scope` (every room) forgotten: it closed. */
export function forget(scope: string, app: string) {
  clearMemory(scope, app);
  const prefix = memoryPrefix(scope, app);
  for (const k of [...cache.keys()]) if (k.startsWith(prefix)) cache.delete(k);
  changed();
}

/** The cache emptied, the device's storage left as it is (tests: a panel reloaded). */
export function dropCache() {
  cache.clear();
  changed();
}
