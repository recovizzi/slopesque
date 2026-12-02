// What an app uses from the applications mode (openspec add-personal-apps, « API des applications »):
// - useAppMemory(appId, key, initial): as useState, a value (JSON) kept on the device — shared by the rooms, or per room
//   when the app says `memory: 'room'` (it follows a change of room) —, found again when the panel opens, forgotten when
//   the app closes;
// - useAppDot(appId): sets or clears the red dot of its bubble (ignored while it is shown; cleared when it shows).
import { useSyncExternalStore } from 'react';
import { useStore } from '../../app/store';
import { memoryKey } from '../../lib/app-memory';
import { MISSING, put, snapshot, subscribe } from './memory';
import { appOf } from './registry';
import { useApps } from './store';

export type SetMemory<T> = (next: T | ((old: T) => T)) => void;

export function useAppMemory<T>(appId: string, key: string, initial: T): [T, SetMemory<T>] {
  const scope = useApps(s => s.scope),
    room = useStore(s => s.room?.room.key ?? '');
  const k = memoryKey(scope, appId, appOf(appId)?.memory === 'room' ? room : null, key);
  const kept = useSyncExternalStore(subscribe, () => snapshot(k));
  const value = kept === MISSING ? initial : (kept as T);
  const set: SetMemory<T> = next => {
    const old = snapshot(k),
      base = old === MISSING ? initial : (old as T);
    put(k, typeof next === 'function' ? (next as (old: T) => T)(base) : next);
  };
  return [value, set];
}

/** Sets (true) or clears (false) the red dot of the app's bubble. */
export function useAppDot(appId: string) {
  return (on = true) => useApps.getState().dot(appId, on);
}
