// Ma Petite Histoire's Paramètres (openspec add-book-app, « Paramètres de l'application »): the author's name copied
// into each new book, the welcome animation, the automatic backup. Kept on the device per server and account
// (`slp-book-settings:<scope>`, like the Navigateur's bookmarks), never in the app's memory (appSlot), which closing
// the app clears; read at the first render, checked by its schema (unreadable or invalid: the defaults).
import { useSyncExternalStore } from 'react';
import { z } from 'zod';
import { scopedLocal } from '../../lib/scoped-store';

export const SETTINGS_VERSION = 1;
export const DEFAULT_AUTHOR = 'gente personne';

export const BookSettingsSchema = z.strictObject({
  schemaVersion: z.literal(SETTINGS_VERSION),
  author: z.strictObject({ name: z.string().min(1).max(120) }),
  /** The welcome animation. */
  splash: z.boolean(),
  autoBackup: z.boolean(),
});
export type BookSettings = z.infer<typeof BookSettingsSchema>;

export const DEFAULT_SETTINGS: BookSettings = {
  schemaVersion: SETTINGS_VERSION,
  author: { name: DEFAULT_AUTHOR },
  splash: true,
  autoBackup: false,
};

/** The storage key's start. */
export const SETTINGS_KEY = 'slp-book-settings:';
const store = scopedLocal(SETTINGS_KEY, raw => {
  const r = BookSettingsSchema.safeParse(raw);
  return r.success ? r.data : DEFAULT_SETTINGS;
});

/** The settings kept for `scope` (none, unreadable or invalid: the defaults). */
export const loadSettings = (scope: string): BookSettings => store.load(scope);

/** The settings changed for `scope`, kept (in memory only when the device refuses). */
export function saveSettings(scope: string, patch: Partial<Omit<BookSettings, 'schemaVersion'>>) {
  store.save(scope, { ...store.read(scope), ...patch });
}

/** The settings of `scope`, followed. */
export const useBookSettings = (scope: string): BookSettings =>
  useSyncExternalStore(store.subscribe, () => store.read(scope));

/** Forgets what was read (tests: the device storage was reset). */
export const resetSettings = () => store.reset();
