// The extension's own settings, from its pages (openspec: panel-persistence): the keyboard shortcut, and « Rester
// ouvert sur toutes les pages » (the permission to every site asked at that moment, a content script registered).
// `chrome` (@types/chrome) is only defined in the extension; `browser` only in Firefox: every use checks it first.
/** Firefox's promise-based WebExtensions API: only what is used here. */
import { ALL_SITES as SITES, PANEL_CLOSE, STORAGE_KEYS, TOGGLE_COMMAND } from '@slopesque/shared';

declare const browser: { commands: { update(detail: { name: string; shortcut: string }): Promise<void> } };

export const inExtension = () => typeof chrome !== 'undefined' && !!chrome.runtime?.id;
/** The extension's permissions API (null on a page: nothing there is given or asked). */
export const permissionsApi = () =>
  typeof chrome !== 'undefined' && typeof chrome.permissions?.contains === 'function' ? chrome : null;

/** What the device keeps, as JSON, under a key: in the extension `chrome.storage.local` (shared with its service worker
 *  and the panels of other tabs), on a page the page's localStorage. A read that fails is `null`. */
export const deviceArea = {
  async get(key: string): Promise<unknown> {
    if (typeof chrome !== 'undefined' && chrome.storage?.local)
      return (await chrome.storage.local.get({ [key]: null }))[key];
    return JSON.parse(localStorage.getItem(key) ?? 'null');
  },
  async set(key: string, value: unknown): Promise<void> {
    if (typeof chrome !== 'undefined' && chrome.storage?.local) await chrome.storage.local.set({ [key]: value });
    else localStorage.setItem(key, JSON.stringify(value));
  },
  /** Calls `take` with the new value each time `key` changes elsewhere (another tab, the service worker); the function
   *  returned stops. */
  follow(key: string, take: (value: unknown) => void): () => void {
    if (typeof chrome !== 'undefined' && chrome.storage?.local && chrome.storage.onChanged) {
      const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
        if (area === 'local' && changes[key]) take(changes[key].newValue);
      };
      chrome.storage.onChanged.addListener(changed);
      return () => chrome.storage.onChanged.removeListener(changed);
    }
    const changed = (e: StorageEvent) => {
      if (e.key === key) take(JSON.parse(e.newValue ?? 'null'));
    };
    addEventListener('storage', changed);
    return () => removeEventListener('storage', changed);
  },
};

const firefox = () => typeof browser !== 'undefined' && !!browser.commands?.update;

export async function shortcut(): Promise<string> {
  if (!inExtension() || !chrome.commands?.getAll) return '';
  const all = await chrome.commands.getAll();
  return all.find(c => c.name === TOGGLE_COMMAND)?.shortcut ?? '';
}

/** Firefox changes the shortcut here; Chrome and Edge only in their own page (opened in a new tab). */
export const canEditShortcut = () => firefox();
export async function setShortcut(value: string) {
  await browser.commands.update({ name: TOGGLE_COMMAND, shortcut: value });
}
export function openShortcutsPage() {
  const url = navigator.userAgent.includes('Edg/') ? 'edge://extensions/shortcuts' : 'chrome://extensions/shortcuts';
  chrome.tabs.create({ url });
}

export async function persistent(): Promise<boolean> {
  if (!inExtension()) return false;
  const { [STORAGE_KEYS.persist]: on } = await chrome.storage.local.get({ [STORAGE_KEYS.persist]: false });
  return !!on && (await chrome.permissions.contains({ origins: SITES }));
}

/** On: asks the browser for every site (refused: stays off, with the reason); the service worker then puts the panel in
 *  every page loaded (and in the tabs already open). Off: the option and the permission go. */
export async function setPersistent(on: boolean): Promise<string> {
  if (!inExtension()) return "Seulement dans l'extension.";
  if (on) {
    let granted: boolean;
    try {
      granted = await chrome.permissions.request({ origins: SITES });
    } catch (e) {
      return `Le navigateur a refusé la demande : ${(e as Error).message}`;
    }
    if (!granted) return "Permission refusée par le navigateur : le panneau reste dans l'onglet où il est ouvert.";
    await chrome.storage.local.set({ [STORAGE_KEYS.open]: true, [STORAGE_KEYS.persist]: true });
    return '';
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.persist]: false });
  // kept when the Navigateur asked for them (its frame's bypass, features/browser/bypass.ts: marked STORAGE_KEYS.frameSites)
  const { [STORAGE_KEYS.frameSites]: forBrowser } = await chrome.storage.local.get({
    [STORAGE_KEYS.frameSites]: false,
  });
  if (!forBrowser) await chrome.permissions.remove({ origins: SITES }).catch(() => {});
  return '';
}

/** The embedded panel asks its page to close it (✕, Échap): the extension's panel hears it from this frame only. */
export const closePanel = () => parent.postMessage(PANEL_CLOSE, '*');
