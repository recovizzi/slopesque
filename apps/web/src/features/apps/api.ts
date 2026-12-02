// What an app uses from the applications mode (openspec add-personal-apps, « API des applications »):
// - useAppMemory(appId, key, initial): as useState, a value (JSON) kept on the device — shared by the rooms, or per room
//   when the app says `memory: 'room'` (it follows a change of room) —, found again when the panel opens, forgotten when
//   the app closes;
// - useAppDot(appId): sets or clears the red dot of its bubble (ignored while it is shown; cleared when it shows);
// - appMemory(appId, key, initial): the same memory outside a component (an action started elsewhere: a chat link
//   opened in the Navigateur).
import { useSyncExternalStore } from 'react';
import { useStore } from '../../app/store';
import { memoryKey } from '../../lib/app-memory';
import { MISSING, put, snapshot, subscribe } from './memory';
import { appOf } from './registry';
import { useApps } from './store';

export type SetMemory<T> = (next: T | ((old: T) => T)) => void;

const keyOf = (scope: string, room: string, appId: string, key: string) =>
  memoryKey(scope, appId, appOf(appId)?.memory === 'room' ? room : null, key);

export function useAppMemory<T>(appId: string, key: string, initial: T): [T, SetMemory<T>] {
  const scope = useApps(s => s.scope),
    room = useStore(s => s.room?.room.key ?? '');
  const k = keyOf(scope, room, appId, key);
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

/** An app's memory outside a component: read and written as useAppMemory does. */
export function appMemory<T>(appId: string, key: string, initial: T) {
  const k = () => keyOf(useApps.getState().scope, useStore.getState().room?.room.key ?? '', appId, key);
  return {
    get: (): T => {
      const kept = snapshot(k());
      return kept === MISSING ? initial : (kept as T);
    },
    set: (value: T) => put(k(), value),
  };
}
