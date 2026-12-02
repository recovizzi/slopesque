// Opening an address in the Navigateur (openspec: add-browser-app; chat-activity, « Liens dans les messages »): from
// its own field, or from elsewhere — a chat link's « Ouvrir dans le navigateur intégré » (an http one opened in https
// first, its fallback kept: lib/address.ts). The tracking permission is asked once (until the app closes: its memory
// `asked`), as the click's first call (design.md, decision 3); once answered, the card of the access to every site is
// due (`bypassOffered`, decision 12). The Navigateur mounted takes the address at once, else when it mounts.
import { readAddress } from '../../lib/address';
import { appMemory } from '../apps/api';
import { useApps } from '../apps/store';
import { askTracking, trackState } from './tracking';

export const APP = 'web';
/** An address to open, and its http fallback (null: none). */
export interface OpenRequest {
  url: string;
  fallback: string | null;
}
const requests = new Set<(r: OpenRequest) => void>();
let pending: OpenRequest | null = null;

/** The Navigateur, mounted, takes the addresses asked from elsewhere (one asked before it mounted, at once). */
export function onOpenRequest(take: (r: OpenRequest) => void) {
  requests.add(take);
  const waiting = pending;
  pending = null;
  if (waiting) take(waiting);
  return () => void requests.delete(take);
}

/** The card of the access to every site, due (the tracking's request answered, either way). */
export const offerSites = () => appMemory(APP, 'bypassOffered', false).set(true);

/** Asks for the tracking when it was never asked (while the app is open) and isn't given: first in a click. Once
 *  answered, the access to every site is offered. */
export function askOnce(asked: boolean, setAsked: (v: boolean) => void): Promise<boolean> | null {
  if (asked || trackState() !== 'off') return null;
  const answer = askTracking();
  setAsked(true);
  return answer.finally(offerSites);
}

/** A chat link opened in the Navigateur (the app opened, or shown, on it). Called from a click. */
export function openInBrowser(url: string) {
  const asked = appMemory(APP, 'asked', false);
  void askOnce(asked.get(), asked.set);
  const a = readAddress(url);
  const r = a?.ok ? { url: a.url, fallback: a.fallback } : { url, fallback: null };
  if (requests.size) requests.forEach(take => take(r));
  else pending = r;
  useApps.getState().launch(APP);
}
