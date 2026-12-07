// The Navigateur's frame shown even by a site refusing frames (openspec: add-browser-app, « Affichage forcé des sites
// qui refusent le cadre »; design.md, decisions 4 and 12): while the app is mounted, a declarativeNetRequest session
// rule removes X-Frame-Options and Content-Security-Policy from the responses of the frames *the panel itself*
// navigates (`initiatorDomains`: the extension's own host) in its tab only (`tabIds`). Measured: the host page's own
// frames are untouched (their initiator is the page), and so are the frames a site nests in itself; a link followed
// inside the site has the site as initiator (not matched): the app opens that address again itself (attempt.ts).
// `declarativeNetRequestWithHostAccess` is in the manifest (no warning); it acts only on the sites given: the host
// permission to every site, optional, asked apart from the tracking (its own card, or « Afficher quand même »);
// « Rester ouvert sur toutes les pages » gives it too (lib/site-access.ts follows it and asks for it). Only in a tab.
import { useEffect } from 'react';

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

/** While the access to every site is given (`on`) and the panel's tab is known, the rule of the tab is in place. */
export function useBypassRule(tab: number | null, on: boolean) {
  useEffect(() => (on && tab !== null ? installBypass(tab) : undefined), [on, tab]);
}
