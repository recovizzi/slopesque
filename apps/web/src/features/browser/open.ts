// Opening an address in the Navigateur (openspec: add-browser-app; chat-activity, « Liens dans les messages »): from
// its own field, or from elsewhere — a chat link's « Ouvrir dans le navigateur intégré ». The tracking permission is
// asked once (until the app closes: its memory `asked`), as the click's first call (design.md, decision 3); the
// Navigateur open takes the address at once, else it is kept as its address and the app opened on it.
import { appMemory } from '../apps/api';
import { useApps } from '../apps/store';
import { askTracking, trackState } from './tracking';

export const APP = 'web';
const requests = new Set<(url: string) => void>();

/** The Navigateur, mounted, takes the addresses asked from elsewhere. */
export function onOpenRequest(take: (url: string) => void) {
  requests.add(take);
  return () => void requests.delete(take);
}

/** Asks for the tracking when it was never asked (while the app is open) and isn't given: first in a click. */
export function askOnce(asked: boolean, setAsked: (v: boolean) => void): Promise<boolean> | null {
  if (asked || trackState() !== 'off') return null;
  const answer = askTracking();
  setAsked(true);
  return answer;
}

/** A chat link opened in the Navigateur (the app opened, or shown, on it). Called from a click. */
export function openInBrowser(url: string) {
  const asked = appMemory(APP, 'asked', false);
  void askOnce(asked.get(), asked.set);
  if (requests.size) requests.forEach(take => take(url));
  else appMemory<string | null>(APP, 'url', null).set(url);
  useApps.getState().launch(APP);
}
