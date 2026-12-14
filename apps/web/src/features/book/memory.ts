// What Ma Petite Histoire may lose (openspec add-book-app, « Paramètres de l'application »): in the app's memory, the
// book open (found again when the panel opens, forgotten when the app closes); for the panel's life only, the backup
// reminder put off (« Plus tard »). The settings are not here (settings.ts).
import { useSyncExternalStore } from 'react';
import { appSlot } from '../apps/api';

const isBookId = (raw: unknown): raw is string | null => raw === null || (typeof raw === 'string' && raw.length > 0);

/** The book open in the studio (null: the home). */
export const OPEN_BOOK = appSlot<string | null>('book', 'open', null, isBookId);

let later = false;
const seen = new Set<string>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** The backup reminder put off until the panel opens again. */
export function useLater(): [boolean, () => void] {
  const value = useSyncExternalStore(subscribe, () => later);
  return [
    value,
    () => {
      later = true;
      listeners.forEach(l => l());
    },
  ];
}

/** The reminder back, the notes unseen (tests). */
export const resetLater = () => {
  later = false;
  seen.clear();
};

/** A note said once for the panel's life (« Le panneau est bas… », the big book's banner): seen, and how to see it. */
export function useSeen(note: string): [boolean, () => void] {
  const value = useSyncExternalStore(subscribe, () => seen.has(note));
  return [
    value,
    () => {
      seen.add(note);
      listeners.forEach(l => l());
    },
  ];
}
