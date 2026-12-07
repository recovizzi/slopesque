// @vitest-environment happy-dom
// The extension's optional permissions followed once (site-access.ts), against a fake `chrome`: listened to while anyone
// listens (and not after), updated when the browser says it changed, asked alone; the access to every site marked once
// given and unmarked once withdrawn, one source for everything that reads it.
import { afterAll, beforeEach, expect, test, vi } from 'vitest';

let origins = false;
const handlers: { added: (() => void)[]; removed: (() => void)[] } = { added: [], removed: [] };
const stored = new Map<string, unknown>();
const request = vi.fn((_: chrome.permissions.Permissions) => Promise.resolve(origins));
const on = (list: (() => void)[]) => ({
  addListener: (f: () => void) => void list.push(f),
  removeListener: (f: () => void) => void list.splice(list.indexOf(f), 1),
});
vi.stubGlobal('chrome', {
  permissions: {
    contains: (p: chrome.permissions.Permissions) => Promise.resolve(p.origins ? origins : false),
    request,
    onAdded: on(handlers.added),
    onRemoved: on(handlers.removed),
  },
  storage: {
    local: {
      set: (o: Record<string, unknown>) =>
        Promise.resolve(void Object.entries(o).forEach(([k, v]) => stored.set(k, v))),
      remove: (k: string) => Promise.resolve(void stored.delete(k)),
    },
  },
});
afterAll(() => void vi.unstubAllGlobals());

const { askSitesAccess, permissionStore, sitesAccess } = await import('./site-access');
const tick = () => new Promise(r => setTimeout(r));

beforeEach(() => {
  origins = false;
  stored.clear();
  request.mockClear();
});

test('followed while someone listens: the browser’s changes reach it, none once the last one stops', async () => {
  const seen = vi.fn();
  const stop = sitesAccess.subscribe(seen);
  await tick();
  expect(sitesAccess.get()).toBe(false);
  origins = true;
  handlers.added.forEach(f => f()); // the browser says the permission was added
  await tick();
  expect([sitesAccess.get(), seen.mock.calls.length]).toEqual([true, 1]);
  stop();
  expect([handlers.added.length, handlers.removed.length]).toEqual([0, 0]);
});

test('two listeners follow the browser once', async () => {
  const a = sitesAccess.subscribe(() => undefined),
    b = sitesAccess.subscribe(() => undefined);
  expect(handlers.added).toHaveLength(1);
  a();
  expect(handlers.added).toHaveLength(1);
  b();
  expect(handlers.added).toHaveLength(0);
  await tick();
});

test('the access asked alone: marked once given, unmarked once withdrawn, not marked when refused', async () => {
  expect(await askSitesAccess()).toBe(false);
  expect(request).toHaveBeenLastCalledWith({ origins: ['https://*/*', 'http://*/*'] });
  expect(stored.has('slp-frame-sites')).toBe(false);
  origins = true;
  expect(await askSitesAccess()).toBe(true);
  expect([stored.get('slp-frame-sites'), sitesAccess.get()]).toEqual([true, true]);
  origins = false; // withdrawn in the browser's settings
  await sitesAccess.refresh();
  expect([stored.has('slp-frame-sites'), sitesAccess.get()]).toEqual([false, false]);
});

test('another permission is its own store, an answer taken as it comes, a refusal or an error is false', async () => {
  const tracking = permissionStore({ permissions: ['webNavigation'] });
  tracking.set(true);
  expect([tracking.get(), sitesAccess.get()]).toEqual([true, false]);
  request.mockRejectedValueOnce(new Error('gesture'));
  expect(await tracking.request()).toBe(false);
});
