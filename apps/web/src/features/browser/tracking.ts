// The Navigateur's tracking (openspec: add-browser-app, « Suivi de navigation », « Site incompatible ou injoignable »;
// design.md, decisions 3 and 4): the optional `webNavigation` permission, read ahead (asking must be the first thing a
// click does: Firefox refuses it outside the user's gesture) and followed (granted, removed); the tab the panel is in;
// and, granted, the events of the site's frame — its address while browsing and how the browser took it (a new entry
// or the current one replaced: Précédent and Suivant, history.ts), its failures (a site refusing the frame, a page http
// under an https one, a site that doesn't load). `chrome` is only defined in the extension: every use
// checks it first. Without it (`pnpm dev`, a page out of a tab): `none`, nothing followed.
import { useSyncExternalStore } from 'react';
import type { Move } from './history';

/** `none`: no tracking possible here; `off`: the permission not given; `on`: given, the tab known. */
export type TrackState = 'none' | 'off' | 'on';
export type FrameError = 'refused' | 'mixed' | 'failed';

// asked alone: the access to every site (the frame's bypass, bypass.ts) has its own card (design.md, decision 12)
const PERM: chrome.permissions.Permissions = { permissions: ['webNavigation'] };
const ext = () => (typeof chrome !== 'undefined' && typeof chrome.permissions?.contains === 'function' ? chrome : null);

let granted = false,
  tab: number | null | undefined, // undefined: not known yet; null: the panel is in no tab
  started = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

const state = (): TrackState => (!ext() || tab === null ? 'none' : granted && tab !== undefined ? 'on' : 'off');

async function sync() {
  const c = ext();
  if (!c) return;
  const on = await c.permissions.contains(PERM).catch(() => false);
  if (on !== granted) {
    granted = on;
    changed();
  }
}

function start() {
  const c = ext();
  if (started || !c) return;
  started = true;
  void sync();
  c.permissions.onAdded?.addListener(() => void sync());
  c.permissions.onRemoved?.addListener(() => void sync());
  const current = c.tabs?.getCurrent?.();
  if (!current) tab = null;
  else
    void current.then(
      t => {
        tab = t?.id ?? null;
        changed();
      },
      () => {
        tab = null;
        changed();
      },
    );
}

function subscribe(l: () => void) {
  start();
  listeners.add(l);
  return () => void listeners.delete(l);
}

/** The tracking's state, kept up to date. */
export const useTrackState = () => useSyncExternalStore(subscribe, state, () => 'none' as const);
/** The panel's tab (null: none, or not known yet). */
export const usePanelTab = () =>
  useSyncExternalStore(
    subscribe,
    () => tab ?? null,
    () => null,
  );
/** The same, outside a component (a chat link opened in the app). */
export const trackState = (): TrackState => (start(), state());

/** Asks the browser for the permission, alone. Call it first in a click's handler, before any `await`. */
export function askTracking(): Promise<boolean> {
  const c = ext();
  if (!c) return Promise.resolve(false);
  return c.permissions.request(PERM).then(
    on => {
      granted = on;
      changed();
      return on;
    },
    () => false,
  );
}

/** Whether a page https is above the panel (Chrome: location.ancestorOrigins; unknown elsewhere: assumed). A page
 *  http can't be framed under it: the browser blocks mixed content. */
export function secureAbove(): boolean {
  const above = (location as Location & { ancestorOrigins?: DOMStringList }).ancestorOrigins;
  return above ? [...Array(above.length).keys()].some(i => above.item(i)?.startsWith('https:')) : true;
}

/** A failure of the site's frame, as webNavigation names it (Chrome's `net::ERR_*`; Firefox's `NS_ERROR_*`): null
 *  when it is none (a navigation replaced by another). */
export function classify(error: string, url: string, secure: boolean): FrameError | null {
  if (/BLOCKED_BY_RESPONSE|XFO|FRAME_ANCESTOR/i.test(error)) return 'refused';
  if (/ABORTED/i.test(error)) return url.startsWith('http:') && secure ? 'mixed' : null;
  return 'failed';
}

/** How the browser took a navigation of the site's frame (design.md, decision 14, measured in Chrome):
 *  `manual_subframe` added an entry to its history (a link, a form, pushState, an anchor), any other transition
 *  replaced the current one (replaceState, location.replace, the tab's own Back: no `forward_back` seen there);
 *  `link` and `form_submit`: Firefox's words, assumed. */
export function moveOf(d: { transitionType?: string; transitionQualifiers?: readonly string[] }): Move {
  const q = d.transitionQualifiers ?? [];
  if (q.includes('forward_back')) return 'traverse';
  if (q.includes('client_redirect')) return 'replace';
  return ['manual_subframe', 'link', 'form_submit'].includes(d.transitionType ?? '') ? 'push' : 'replace';
}

export interface FrameSink {
  /** The address the site's frame shows now, and how it took the place of the one before. */
  url(url: string, move: Move): void;
  error(kind: FrameError, url: string, detail: string): void;
}
type Nav = {
  tabId: number;
  frameId: number;
  parentFrameId?: number;
  url: string;
  transitionType?: string;
  transitionQualifiers?: string[];
};

/** Follows the site's frame: `expect(url)` before the frame is given an address (or made again); its first event in
 *  this tab with that address names it (its frameId, kept while it browses; its parent, the panel's frame). */
export function watchFrame(sink: FrameSink): { expect(url: string): void; stop(): void } {
  const nav = ext()?.webNavigation;
  if (!nav || typeof tab !== 'number') return { expect: () => undefined, stop: () => undefined };
  const me = tab;
  let frame = -1,
    parent = -1,
    expected: string | null = null,
    committed = false;
  const mine = (d: Nav) => {
    if (d.tabId !== me) return false;
    if (expected !== null && d.url === expected && (parent < 0 || d.parentFrameId === parent)) {
      frame = d.frameId;
      parent = d.parentFrameId ?? -1;
      expected = null;
      committed = false;
    }
    return d.frameId === frame;
  };
  const before = (d: Nav) => {
    if (mine(d)) committed = false;
  };
  const commit = (d: Nav) => {
    if (!mine(d)) return;
    committed = true;
    sink.url(d.url, moveOf(d));
  };
  const moved = (d: Nav) => {
    if (mine(d)) sink.url(d.url, moveOf(d));
  };
  const failed = (d: Nav & { error: string }) => {
    if (!mine(d) || committed) return;
    const kind = classify(d.error, d.url, secureAbove());
    if (kind) sink.error(kind, d.url, d.error);
  };
  nav.onBeforeNavigate.addListener(before);
  nav.onCommitted.addListener(commit);
  nav.onHistoryStateUpdated.addListener(moved);
  nav.onReferenceFragmentUpdated.addListener(moved);
  nav.onErrorOccurred.addListener(failed);
  return {
    expect: url => {
      expected = url;
    },
    stop: () => {
      nav.onBeforeNavigate.removeListener(before);
      nav.onCommitted.removeListener(commit);
      nav.onHistoryStateUpdated.removeListener(moved);
      nav.onReferenceFragmentUpdated.removeListener(moved);
      nav.onErrorOccurred.removeListener(failed);
    },
  };
}
