// The Navigateur's frame bypass (bypass.ts), against a fake `chrome`: the session rule — only the frames the panel
// itself navigates, in its tab, their refusing headers removed —, put in place and removed; the permission asked alone,
// and with the tracking in one prompt.
import { afterAll, expect, test, vi } from 'vitest';

const updateSessionRules = vi.fn((_: chrome.declarativeNetRequest.UpdateRuleOptions) => Promise.resolve());
const request = vi.fn((_: chrome.permissions.Permissions) => Promise.resolve(true));
const event = () => ({ addListener: () => undefined, removeListener: () => undefined });
vi.stubGlobal('chrome', {
  permissions: { contains: () => Promise.resolve(false), request, onAdded: event(), onRemoved: event() },
  runtime: { getURL: (p: string) => `chrome-extension://abcdefgh/${p}` },
  tabs: { getCurrent: () => Promise.resolve({ id: 7 }) },
  declarativeNetRequest: { updateSessionRules },
});
afterAll(() => void vi.unstubAllGlobals());

const { BYPASS_PERM, askBypass, bypassRule, installBypass } = await import('./bypass');
const { askTracking } = await import('./tracking');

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

test('put in place for the tab (replacing its previous one), removed by the function returned', () => {
  const remove = installBypass(7);
  expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [7], addRules: [bypassRule(7, 'abcdefgh')] });
  remove();
  expect(updateSessionRules).toHaveBeenLastCalledWith({ removeRuleIds: [7] });
});

test('asked alone (from the refused card), and with the tracking in a single prompt', async () => {
  await askBypass();
  expect(request).toHaveBeenLastCalledWith(BYPASS_PERM);
  await askTracking();
  expect(request).toHaveBeenLastCalledWith({
    permissions: ['webNavigation', 'declarativeNetRequestWithHostAccess'],
    origins: ['https://*/*', 'http://*/*'],
  });
});
