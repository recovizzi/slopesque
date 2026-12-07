// The extension's optional permissions, followed once (openspec add-browser-app, design.md decisions 3, 4 and 12;
// add-sound-player, decision 1): a store per permission — whether it is given, kept up to date while something listens
// (`permissions.onAdded` / `onRemoved`), asked from a click — and the one that matters most, « the access to every
// site »: the Navigateur's frame bypass, the sound's hook in the sites framed and « Rester ouvert sur toutes les
// pages » all read it. `chrome` is only defined in the extension: without it nothing is given and nothing is asked.
import { ALL_SITES, STORAGE_KEYS } from '@slopesque/shared';

const api = () => (typeof chrome !== 'undefined' && typeof chrome.permissions?.contains === 'function' ? chrome : null);

export interface PermissionStore {
  /** Listens to the permission (and starts following the browser while anyone does); the function returned stops. */
  subscribe(listener: () => void): () => void;
  /** Whether it is given, as last known (false until the first answer of the browser). */
  get(): boolean;
  /** Asks the browser again whether it is given. */
  refresh(): Promise<void>;
  /** Takes `on` as what the browser answered (a request's answer, without asking again). */
  set(on: boolean): void;
  /** Asks the user. Call it first in a click's handler, before any `await` (Firefox refuses it outside the gesture). */
  request(): Promise<boolean>;
}

/** A permission followed. `onRefresh`: told each time the browser was asked whether it is given. */
export function permissionStore(
  perm: chrome.permissions.Permissions,
  onRefresh?: (given: boolean) => void,
): PermissionStore {
  let given = false,
    stop: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const set = (on: boolean) => {
    if (on === given) return;
    given = on;
    listeners.forEach(l => l());
  };
  const refresh = async () => {
    const c = api();
    if (!c) return;
    const on = await c.permissions.contains(perm).catch(() => false);
    onRefresh?.(on);
    set(on);
  };
  const follow = () => {
    const c = api();
    if (!c) return () => undefined;
    const sync = () => void refresh();
    sync();
    c.permissions.onAdded?.addListener(sync);
    c.permissions.onRemoved?.addListener(sync);
    return () => {
      c.permissions.onAdded?.removeListener(sync);
      c.permissions.onRemoved?.removeListener(sync);
    };
  };
  return {
    subscribe(listener) {
      if (!listeners.size) stop = follow();
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (!listeners.size) {
          stop?.();
          stop = null;
        }
      };
    },
    get: () => given,
    refresh,
    set,
    request() {
      const c = api();
      return c
        ? c.permissions.request(perm).then(
            on => on,
            () => false,
          )
        : Promise.resolve(false);
    },
  };
}

/** The access to every site: given while the Navigateur marked it as its own, the mark goes once it is withdrawn. */
export const sitesAccess = permissionStore({ origins: ALL_SITES }, given => {
  if (!given)
    void api()
      ?.storage?.local.remove(STORAGE_KEYS.frameSites)
      .catch(() => undefined); // withdrawn: no longer the Navigateur's
});

/** Asks the browser for the access to every site, alone (never with another permission), and marks it as given for the
 *  frame (`STORAGE_KEYS.frameSites`: turning « Rester ouvert sur toutes les pages » off keeps it then, lib/ext.ts). */
export async function askSitesAccess(): Promise<boolean> {
  const on = await sitesAccess.request();
  if (on)
    await api()
      ?.storage?.local.set({ [STORAGE_KEYS.frameSites]: true })
      .catch(() => undefined);
  await sitesAccess.refresh();
  return on;
}
