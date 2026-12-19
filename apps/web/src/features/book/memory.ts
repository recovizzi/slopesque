// What Ma Petite Histoire may lose (openspec add-book-app, « Paramètres de l'application »): in the app's memory, the
// book open (found again when the panel opens, forgotten when the app closes); for the panel's life only, the backup
// reminder put off (« Plus tard »). The settings are not here (settings.ts).
import { useSyncExternalStore } from 'react';
import { appSlot } from '../apps/api';

const isBookId = (raw: unknown): raw is string | null => raw === null || (typeof raw === 'string' && raw.length > 0);

/** The book open in the studio (null: the home). */
export const OPEN_BOOK = appSlot<string | null>('book', 'open', null, isBookId);

// What was said or put off, for the panel's life: one set of names, followed by the views.
const raised = new Set<string>();
const listeners = new Set<() => void>();
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

/** A flag of the panel's life: whether it is raised, and how to raise it (the views told). */
function usePanelFlag(name: string): [boolean, () => void] {
  const value = useSyncExternalStore(subscribe, () => raised.has(name));
  return [
    value,
    () => {
      raised.add(name);
      listeners.forEach(l => l());
    },
  ];
}

/** The backup reminder put off until the panel opens again. */
export const useLater = () => usePanelFlag('later:');

/** The reminder back, the notes unseen (tests). */
export const resetLater = () => raised.clear();

/** A note said once for the panel's life (« Le panneau est bas… », the big book's banner): seen, and how to see it. */
export const useSeen = (note: string) => usePanelFlag('seen:' + note);
