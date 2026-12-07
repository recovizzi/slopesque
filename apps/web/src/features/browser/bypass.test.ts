// @vitest-environment happy-dom
// The Navigateur's frame bypass (bypass.ts) and its permissions' sequencing (open.ts), against a fake `chrome`: the
// session rule — only the frames the panel itself navigates, in its tab, their refusing headers removed —, put in
// place and removed; the access to every site asked alone, marked once given (kept when « Rester ouvert sur toutes les
// pages » is turned off), unmarked once withdrawn; the tracking asked alone, its answer making the access's card due.
import { afterAll, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => ({ request: () => Promise.resolve({ ok: true, value: null }) }));
const updateSessionRules = vi.fn((_: chrome.declarativeNetRequest.UpdateRuleOptions) => Promise.resolve());
let answer = true,
  sites = false;
const request = vi.fn((_: chrome.permissions.Permissions) => Promise.resolve(answer));
const stored = new Map<string, unknown>();
const event = () => ({ addListener: () => undefined, removeListener: () => undefined });
vi.stubGlobal('chrome', {
  permissions: {
    contains: (p: chrome.permissions.Permissions) => Promise.resolve(p.origins ? sites : false),
    request,
    onAdded: event(),
    onRemoved: event(),
  },
  runtime: { getURL: (p: string) => `chrome-extension://abcdefgh/${p}` },
  tabs: { getCurrent: () => Promise.resolve({ id: 7 }) },
  storage: {
    local: {
      set: (o: Record<string, unknown>) =>
        Promise.resolve(void Object.entries(o).forEach(([k, v]) => stored.set(k, v))),
      remove: (k: string) => Promise.resolve(void stored.delete(k)),
    },
  },
  declarativeNetRequest: { updateSessionRules },
});
afterAll(() => void vi.unstubAllGlobals());

const { bypassReady, bypassRule, installBypass } = await import('./bypass');
const { askSitesAccess } = await import('../../lib/site-access');
const MARK = 'slp-frame-sites';
const { askTracking } = await import('./tracking');
const { askOnce } = await import('./open');
const { ASKED, BYPASS_OFFERED } = await import('./memory');
beforeEach(() => {
  request.mockClear();
  answer = true;
});

test("the rule: the frames the extension navigates (its host as initiator), in the panel's tab, headers removed", () => {
  expect(bypassRule(42, 'abcdefgh')).toEqual({
    id: 42,
    priority: 1,
    action: {
      type: 'modifyHeaders',
      responseHeaders: [
        { header: 'x-frame-options', operation: 'remove' },
        { header: 'content-security-policy', operation: 'remove' },
      ],
    },
    condition: { tabIds: [42], resourceTypes: ['sub_frame'], initiatorDomains: ['abcdefgh'] },
  });
});

test('put in place for the tab (replacing its previous one), removed by the function returned', async () => {
  const remove = installBypass(7);
  expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [7], addRules: [bypassRule(7, 'abcdefgh')] });
  remove();
  expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [7] });
  await bypassReady(9); // awaited before a refused page is opened again
  expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [9], addRules: [bypassRule(9, 'abcdefgh')] });
});

test('the access to every site asked alone; given, marked as the Navigateur’s; refused, not', async () => {
  answer = false;
  expect(await askSitesAccess()).toBe(false);
  expect(request).toHaveBeenLastCalledWith({ origins: ['https://*/*', 'http://*/*'] });
  expect(stored.has(MARK)).toBe(false);
  answer = sites = true;
  expect(await askSitesAccess()).toBe(true);
  expect(stored.get(MARK)).toBe(true);
  sites = false; // withdrawn (the browser's settings): no longer marked once seen
  answer = false;
  await askSitesAccess();
  expect(stored.has(MARK)).toBe(false);
});

test('the tracking asked alone (never with the sites); its answer, either way, makes the access’s card due', async () => {
  const offered = BYPASS_OFFERED,
    asked = ASKED;
  await askTracking();
  expect(request).toHaveBeenLastCalledWith({ permissions: ['webNavigation'] });
  expect(offered.get()).toBe(false); // asked directly: no card (only through askOnce)
  answer = false;
  const refused = askOnce(false, asked.set);
  expect(request).toHaveBeenCalledTimes(2); // asked in the click, before any await
  expect(offered.get()).toBe(false); // not before the answer
  expect(await refused).toBe(false);
  expect(asked.get()).toBe(true);
  expect(offered.get()).toBe(true);
  expect(askOnce(true, asked.set)).toBeNull(); // asked once only
  expect(request).toHaveBeenCalledTimes(2);
});
