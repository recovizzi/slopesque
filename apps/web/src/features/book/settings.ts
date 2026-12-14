// Ma Petite Histoire's Paramètres (openspec add-book-app, « Paramètres de l'application »): the author's name copied
// into each new book, the welcome animation, the automatic backup. Kept on the device per server and account
// (`slp-book-settings:<scope>`, like the Navigateur's bookmarks), never in the app's memory (appSlot), which closing
// the app clears; read at the first render, checked by the model (unreadable or invalid: the defaults).
import { BookSettingsSchema, DEFAULT_SETTINGS, type BookSettings } from '@slopesque/book';
import { useSyncExternalStore } from 'react';

/** The storage key's start. */
export const SETTINGS_KEY = 'slp-book-settings:';
const cache = new Map<string, BookSettings>();
const listeners = new Set<() => void>();

/** The settings kept for `scope` (none, unreadable or invalid: the defaults). */
export function loadSettings(scope: string): BookSettings {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SETTINGS_KEY + scope) ?? 'null');
    const r = BookSettingsSchema.safeParse(raw);
    return r.success ? r.data : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function read(scope: string): BookSettings {
  let s = cache.get(scope);
  if (!s) {
    s = loadSettings(scope);
    cache.set(scope, s);
  }
  return s;
}

/** The settings changed for `scope`, kept (in memory only when the device refuses). */
export function saveSettings(scope: string, patch: Partial<Omit<BookSettings, 'schemaVersion'>>) {
  const next = { ...read(scope), ...patch };
  cache.set(scope, next);
  try {
    localStorage.setItem(SETTINGS_KEY + scope, JSON.stringify(next));
  } catch {
    /* full or refused: kept in memory for the panel's life */
  }
  listeners.forEach(l => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The settings of `scope`, followed. */
export function useBookSettings(scope: string): BookSettings {
  return useSyncExternalStore(subscribe, () => read(scope));
}

/** Forgets what was read (tests: the device storage was reset). */
export const resetSettings = () => cache.clear();
