// The Navigateur's frame shown even by a site refusing frames (openspec: add-browser-app, « Affichage forcé des sites
// qui refusent le cadre »; design.md, decisions 4 and 12): while the app is mounted, a declarativeNetRequest session
// rule removes X-Frame-Options and Content-Security-Policy from the responses of the frames *the panel itself*
// navigates (`initiatorDomains`: the extension's own host) in its tab only (`tabIds`). Measured: the host page's own
// frames are untouched (their initiator is the page), and so are the frames a site nests in itself; a link followed
// inside the site has the site as initiator (not matched): the app opens that address again itself (attempt.ts).
// `declarativeNetRequestWithHostAccess` is in the manifest (no warning); it acts only on the sites given: the host
// permission to every site, optional, asked apart from the tracking (its own card, or « Afficher quand même »);
// « Rester ouvert sur toutes les pages » gives it too. Given from here, it is marked (`slp-frame-sites`) so that turning
// that option off keeps it (lib/ext.ts). Only in a tab.
import { useEffect, useSyncExternalStore } from 'react';
import { ALL_SITES, STORAGE_KEYS } from '@slopesque/shared';

export const BYPASS_PERM = { origins: ALL_SITES };
/** Set while the access to every site was given by the Navigateur (lib/ext.ts keeps it then). */
export const MARK = STORAGE_KEYS.frameSites;
/** The response headers that refuse a frame (CSP: its frame-ancestors, the header can only be removed whole). */
export const REFUSING_HEADERS = ['x-frame-options', 'content-security-policy'];

/** The session rule of the panel in tab `tabId` (its id: the tab's), `host`: the extension's own (its pages' origin). */
export function bypassRule(tabId: number, host: string): chrome.declarativeNetRequest.Rule {
  return {
    id: tabId,
    priority: 1,
    action: {
      type: 'modifyHeaders',
      responseHeaders: REFUSING_HEADERS.map(header => ({ header, operation: 'remove' as const })),
    },
    condition: { tabIds: [tabId], resourceTypes: ['sub_frame'], initiatorDomains: [host] },
  };
}

const ext = () => (typeof chrome !== 'undefined' && typeof chrome.permissions?.contains === 'function' ? chrome : null);
let granted = false,
  started = false;
const listeners = new Set<() => void>();

async function sync() {
  const c = ext();
  if (!c) return;
  const on = await c.permissions.contains(BYPASS_PERM).catch(() => false);
  if (!on) void c.storage?.local.remove(MARK).catch(() => undefined); // withdrawn: no longer the Navigateur's
  if (on === granted) return;
  granted = on;
  listeners.forEach(l => l());
}
function subscribe(l: () => void) {
  const c = ext();
  if (!started && c) {
    started = true;
    void sync();
    c.permissions.onAdded?.addListener(() => void sync());
    c.permissions.onRemoved?.addListener(() => void sync());
  }
  listeners.add(l);
  return () => void listeners.delete(l);
}
const bypassGranted = () => granted;

/** Puts the rule of tab `tab` in place (replacing its previous one): done once the promise resolves. */
export function bypassReady(tab: number): Promise<void> {
  const dnr = ext()?.declarativeNetRequest;
  if (!dnr?.updateSessionRules) return Promise.resolve();
  const rule = bypassRule(tab, new URL(chrome.runtime.getURL('')).host);
  return dnr.updateSessionRules({ removeRuleIds: [rule.id], addRules: [rule] }).catch(() => undefined);
}

/** Installs the rule of tab `tab`; the function returned removes it. */
export function installBypass(tab: number): () => void {
  const dnr = ext()?.declarativeNetRequest;
  if (!dnr?.updateSessionRules) return () => undefined;
  void bypassReady(tab);
  return () => void dnr.updateSessionRules({ removeRuleIds: [tab] }).catch(() => undefined);
}

/** Whether the bypass is given; while it is and the panel's tab is known (`tab`), the rule is in place. */
export function useBypass(tab: number | null): boolean {
  const on = useSyncExternalStore(subscribe, bypassGranted, () => false);
  useEffect(() => (on && tab !== null ? installBypass(tab) : undefined), [on, tab]);
  return on;
}

/** Asks the browser for the access to every site, alone (never with the tracking). First in a click's handler. */
export function askBypass(): Promise<boolean> {
  const c = ext();
  if (!c) return Promise.resolve(false);
  return c.permissions.request(BYPASS_PERM).then(
    async on => {
      if (on) await c.storage?.local.set({ [MARK]: true }).catch(() => undefined);
      await sync();
      return on;
    },
    () => false,
  );
}
