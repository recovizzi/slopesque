// The personal apps kept on this device (openspec add-personal-apps, panel-persistence « Applications ouvertes gardées
// sur l'appareil »): which apps are open (their order, when each was opened) and the one shown, per server and account;
// and each app's memory (features/apps/api.ts, useAppMemory), shared by the rooms or kept per room. In the panel page's
// localStorage, as the chat's draft (chat-draft.ts): read at once, on the first render. Never sent anywhere.

declare const __RELEASE__: boolean; // vite.config.ts: SLOPESQUE_RELEASE=1 at the build

const OPEN = 'slp-apps:';
const MEMORY = 'slp-app:';
const BOOKMARKS = 'slp-bookmarks:'; // the Navigateur's bookmarks: not the app's memory, kept when it closes
/** The development build only (never in the released one, __RELEASE__): « Bientôt » apps open as an empty shell, for
 *  the end-to-end tests of the rule of 5 while one app only is ready (design.md, decision 6). */
const TRY_SOON = 'slp-apps-try-soon';

/** Whose apps: one server, one account ('' before both are known). */
export const appsScope = (server: string, me: string) => (server && me ? `${server}|${me}` : '');

/** What was kept for `scope` (parsed JSON, checked by the caller: features/apps/model.ts restore), or null. */
export function loadOpenApps(scope: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(OPEN + scope) ?? 'null');
  } catch {
    return null; // refused (private mode) or broken: nothing kept
  }
}

export function saveOpenApps(scope: string, kept: unknown) {
  try {
    localStorage.setItem(OPEN + scope, JSON.stringify(kept));
  } catch {
    /* full or refused: the apps work without it */
  }
}

/** Where everything `app` keeps for `scope` starts. */
export const memoryPrefix = (scope: string, app: string) => `${MEMORY}${app}|${scope}|`;
/** The storage key of one value of an app's memory: per room (`room`), or shared by the rooms (null). */
export const memoryKey = (scope: string, app: string, room: string | null, key: string) =>
  `${memoryPrefix(scope, app)}${room ?? '*'}|${key}`;

/** A value of an app's memory (undefined: none kept). */
export function readMemory(storageKey: string): unknown {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  } catch {
    return undefined;
  }
}

export function writeMemory(storageKey: string, value: unknown) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(value));
  } catch {
    /* full or refused: kept in memory only */
  }
}

/** Everything `app` kept for `scope`, in every room: its memory freed when it closes. The keys removed. */
export function clearMemory(scope: string, app: string): string[] {
  const prefix = memoryPrefix(scope, app),
    gone: string[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) gone.push(k);
    }
    for (const k of gone) localStorage.removeItem(k);
  } catch {
    /* refused: nothing was kept */
  }
  return gone;
}

/** « Bientôt » apps can be opened (development build, set by the tests): see TRY_SOON. */
export function trySoon(): boolean {
  if (__RELEASE__) return false;
  try {
    return localStorage.getItem(TRY_SOON) === '1';
  } catch {
    return false;
  }
}

/** The Navigateur's bookmarks kept for `scope` (a list of addresses; none or broken: []). Apart from the app's memory:
 *  closing the app, by hand or after a week, never frees them. */
export function loadBookmarks(scope: string): string[] {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(BOOKMARKS + scope) ?? 'null');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export function saveBookmarks(scope: string, list: readonly string[]) {
  try {
    localStorage.setItem(BOOKMARKS + scope, JSON.stringify(list));
  } catch {
    /* full or refused: kept in memory only */
  }
}

/** Whether bookmarks were ever kept apart for `scope` (the one-time move from the app's memory is done). */
export const hasBookmarks = (scope: string) => {
  try {
    return localStorage.getItem(BOOKMARKS + scope) !== null;
  } catch {
    return true; // storage refused: nothing to move
  }
};
