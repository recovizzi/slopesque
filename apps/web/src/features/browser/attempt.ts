// What the Navigateur does when its frame fails (openspec: add-browser-app, « Affichage forcé des sites qui refusent le
// cadre », « Adresses http, https d'abord »; design.md, decisions 4, 12 and 13), without React: tested in
// attempt.test.ts. A refused page, the bypass given, is opened again by the app itself, once per address (a link
// followed inside a site isn't matched by the rule: its initiator is the site); an https address with an http
// fallback that fails tries the fallback; else the card. Both failing: an https version *refused* keeps its card
// (« Afficher quand même », the site exists in https), any other the http one's, saying the https one failed too.
import type { FrameError } from './tracking';

export interface Failure {
  kind: FrameError;
  url: string;
  detail: string;
  /** The https version of this http address was tried first, and failed. */
  httpsFailed: boolean;
}
/** A failure as the frame reports it. */
export type Seen = Omit<Failure, 'httpsFailed'>;

/** The address being opened: its http fallback while the https one hasn't loaded, the https one's failure once tried. */
export interface Attempt {
  fallback: string | null;
  first: Seen | null;
}
export const NO_ATTEMPT: Attempt = { fallback: null, first: null };

export type Next = { reopen: string } | { load: string } | { show: Failure };

/** The next step after the frame's failure `seen`; `retried`: the address already opened again after a refusal. */
export function afterFailure(
  seen: Seen,
  at: Attempt,
  retried: string | null,
  bypass: boolean,
): { next: Next; attempt: Attempt } {
  if (seen.kind === 'refused' && bypass && retried !== seen.url) return { next: { reopen: seen.url }, attempt: at };
  if (at.fallback && seen.url !== at.fallback)
    return { next: { load: at.fallback }, attempt: { fallback: null, first: seen } };
  const show: Failure =
    at.first?.kind === 'refused' ? { ...at.first, httpsFailed: false } : { ...seen, httpsFailed: !!at.first };
  return { next: { show }, attempt: NO_ATTEMPT };
}
