// Opening an app with a request (openspec add-draw-app, « API des applications », design decision 10): the one way,
// for the panel or another app, to open an app — shown, opened (the 6th's confirmation included), the launcher closed —
// and hand it what to do. Each app declares its requests' type in its own module, by augmenting AppRequests:
//   declare module '../apps/open' { interface AppRequests { web: OpenRequest } }
// so nothing here names an app. A request waits in memory (a Blob fits; never on the disk) until its app takes it
// (useAppRequest: at its mount, or at once when it is mounted); one per app, the last one wins; it lives while its
// app is open or asked for: dropped when the 6th's confirmation is cancelled, when the app closes (by hand, after a
// week, another account).
import { useEffect, useEffectEvent } from 'react';
import type { IconName } from '../../design';
import type { AppId } from './catalog';
import { useApps } from './store';

/** Each app's request, by its id: augmented by the app's own module. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface augmented by each app's module
export interface AppRequests {}
export type AppWithRequests = Extract<keyof AppRequests, AppId>;

/** Where a work made in the app opened goes back to (« Répondre à Léa avec ce dessin », « Remplacer l'image du
 *  document »): its label and icon, what delivers the file — an error to say, or null once done — and the words of its
 *  success, said by the app once delivered (a Toast; `deliver` says nothing itself). */
export interface ReturnPath {
  label: string;
  icon: IconName;
  /** The Toast once delivered (« Dessin envoyé en réponse »); « Dessin envoyé » when absent. */
  done?: string;
  deliver(file: Blob): Promise<string | null>;
}

const waiting = new Map<string, unknown>();
/** The app mounted that takes its requests (one per app: the last mounted). */
const takers = new Map<string, (request: unknown) => void>();

/** The requests waiting and the apps taking them forgotten (tests). */
export function resetRequests() {
  waiting.clear();
  takers.clear();
}

/** A request lives while its app is open, or while opening it is asked (the 6th's confirmation). */
function alive(id: string) {
  const { open, ask } = useApps.getState();
  return open.some(o => o.id === id) || (ask?.kind === 'sixth' && ask.id === id);
}

/** The request of `id` handed to its app, when the app is open and mounted. */
function deliver(id: string) {
  const take = takers.get(id);
  if (!take || !waiting.has(id) || !useApps.getState().open.some(o => o.id === id)) return;
  const request = waiting.get(id);
  waiting.delete(id);
  take(request);
}

/** The requests of the apps no longer open nor asked for, dropped. */
function prune() {
  for (const id of [...waiting.keys()]) if (!alive(id)) waiting.delete(id);
}
useApps.subscribe(prune);

/** Opens `id` (or shows it) with `request`; an app that takes none: opened, or shown. Called from a click. */
export function openApp<K extends AppWithRequests>(id: K, request: AppRequests[K]): void;
export function openApp(id: AppId): void;
export function openApp(id: AppId, ...request: [unknown?]) {
  if (request.length) waiting.set(id, request[0]);
  useApps.getState().launch(id);
  prune(); // not opened (a « Bientôt » app): nothing changed in the store
  deliver(id);
}

/** The launcher opened, as the « Applis » bubble does. */
export const openLauncher = () => useApps.getState().setLauncher(true);

/** The app `id`, mounted, takes the request waiting for it, then each new one at once. */
export function useAppRequest<K extends AppWithRequests>(id: K, take: (request: AppRequests[K]) => void) {
  // the request's type is the one openApp was given for this id (AppRequests)
  const taking = useEffectEvent((request: unknown) => take(request as AppRequests[K]));
  useEffect(() => {
    const taker = (request: unknown) => taking(request);
    takers.set(id, taker);
    deliver(id);
    return () => {
      if (takers.get(id) === taker) takers.delete(id);
    };
  }, [id]);
}
