// What an app uses from the applications mode (openspec add-personal-apps, « API des applications »):
// - appSlot(app, key, initial, isValid): one value of the app's memory, declared once, in a module of the app: kept on
//   the device (JSON) — shared by the rooms, or per room when the app says `memory: 'room'` (it follows a change of
//   room) —, found again when the panel opens, forgotten when the app closes. A value read back that `isValid`
//   refuses (an older version's, a broken one) is the initial value;
// - useAppSlot(slot): the slot as useState, in a component; slot.get() / slot.set(v): outside a component (an action
//   started elsewhere: a chat link opened in the Navigateur);
// - useAppsScope(): whose apps these are (« server|account », '' before the account is known), what a store of an
//   app kept on the device is keyed by; useAppShown(appId): whether the app is the one on the stage;
// - useAppDot(appId): sets or clears the red dot of its bubble (ignored while it is shown; cleared when it shows).
import { useSyncExternalStore } from 'react';
import { useStore } from '../../app/store';
import { memoryKey } from '../../lib/app-memory';
import { MISSING, put, snapshot, subscribe } from './memory';
import { appOf, type AppId } from './catalog';
import { useApps } from './store';

export type SetMemory<T> = (next: T | ((old: T) => T)) => void;

const keyOf = (scope: string, room: string, appId: AppId, key: string) =>
  memoryKey(scope, appId, appOf(appId).memory === 'room' ? room : null, key);

export interface AppSlot<T> {
  readonly app: AppId;
  readonly key: string;
  readonly initial: T;
  /** The value as stored when it is sound: the stored object itself (it never changes between reads). */
  readonly isValid: (raw: unknown) => raw is T;
  /** The value now (outside a component). */
  get(): T;
  set(value: T): void;
}

/** One value of an app's memory. The value written is always the storage's `JSON` form of a `T`. */
export function appSlot<T>(app: AppId, key: string, initial: T, isValid: (raw: unknown) => raw is T): AppSlot<T> {
  const k = () => keyOf(useApps.getState().scope, useStore.getState().room?.room.key ?? '', app, key);
  return {
    app,
    key,
    initial,
    isValid,
    get: () => valueOf(snapshot(k()), initial, isValid),
    set: value => put(k(), value),
  };
}

const valueOf = <T>(kept: unknown, initial: T, isValid: (raw: unknown) => raw is T): T =>
  kept !== MISSING && isValid(kept) ? kept : initial;

export function useAppSlot<T>(slot: AppSlot<T>): [T, SetMemory<T>] {
  const scope = useApps(s => s.scope),
    room = useStore(s => s.room?.room.key ?? '');
  const k = keyOf(scope, room, slot.app, slot.key);
  const kept = useSyncExternalStore(subscribe, () => snapshot(k));
  const value = valueOf(kept, slot.initial, slot.isValid);
  const set: SetMemory<T> = next => {
    const base = valueOf(snapshot(k), slot.initial, slot.isValid);
    put(k, typeof next === 'function' ? (next as (old: T) => T)(base) : next);
  };
  return [value, set];
}

/** Whose apps these are: one server, one account ('' before both are known). */
export const useAppsScope = () => useApps(s => s.scope);

/** Whether the app is the one on the stage (not merely open behind another). */
export const useAppShown = (appId: AppId) => useApps(s => s.active === appId);

/** Sets (true) or clears (false) the red dot of the app's bubble. */
export function useAppDot(appId: AppId) {
  return (on = true) => useApps.getState().dot(appId, on);
}
