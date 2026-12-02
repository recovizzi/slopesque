// @vitest-environment happy-dom
// The Navigateur's tracking (openspec: add-browser-app, design.md decisions 3 and 4), against a fake `chrome`: the
// permission read ahead and followed, asked; the site's frame named by its first event with the address given, then
// followed (its address, its failures), the other frames ignored; the failures classified.
import { afterAll, describe, expect, test, vi } from 'vitest';

type Listener = (d: Record<string, unknown>) => void;
const event = () => {
  const ls = new Set<Listener>();
  return {
    addListener: (l: Listener) => void ls.add(l),
    removeListener: (l: Listener) => void ls.delete(l),
    fire: (d: Record<string, unknown>) => ls.forEach(l => l(d)),
    size: () => ls.size,
  };
};
let granted = false;
const nav = {
  onBeforeNavigate: event(),
  onCommitted: event(),
  onHistoryStateUpdated: event(),
  onReferenceFragmentUpdated: event(),
  onErrorOccurred: event(),
};
const added = event();
vi.stubGlobal('chrome', {
  permissions: {
    contains: () => Promise.resolve(granted),
    request: () => Promise.resolve((granted = true)),
    onAdded: added,
    onRemoved: event(),
  },
  tabs: { getCurrent: () => Promise.resolve({ id: 7 }) },
  webNavigation: nav,
});
afterAll(() => void vi.unstubAllGlobals());

const { askTracking, classify, trackState, watchFrame } = await import('./tracking');
const tick = () => new Promise(r => setTimeout(r, 0));

describe('classify', () => {
  test('a frame refused by the site (X-Frame-Options, CSP frame-ancestors), in Chrome and Firefox words', () => {
    expect(classify('net::ERR_BLOCKED_BY_RESPONSE', 'https://a.fr/', true)).toBe('refused');
    expect(classify('NS_ERROR_XFO_VIOLATION', 'https://a.fr/', true)).toBe('refused');
    expect(classify('NS_ERROR_CSP_FRAME_ANCESTOR_VIOLATION', 'https://a.fr/', true)).toBe('refused');
  });
  test('aborted: a page http under an https one (mixed content), else a navigation replaced', () => {
    expect(classify('net::ERR_ABORTED', 'http://a.fr/', true)).toBe('mixed');
    expect(classify('net::ERR_ABORTED', 'http://a.fr/', false)).toBeNull();
    expect(classify('net::ERR_ABORTED', 'https://a.fr/', true)).toBeNull();
  });
  test('anything else: the site did not load', () => {
    expect(classify('net::ERR_NAME_NOT_RESOLVED', 'https://a.fr/', true)).toBe('failed');
  });
});

test('the permission read ahead, then asked: the tab known, the state on', async () => {
  expect(trackState()).toBe('off');
  await tick();
  expect(trackState()).toBe('off');
  expect(await askTracking()).toBe(true);
  expect(trackState()).toBe('on');
});

test("the site's frame named by its first event with the address given, then followed; the others ignored", () => {
  const url = vi.fn(),
    error = vi.fn();
  const w = watchFrame({ url, error });
  const base = { tabId: 7, parentFrameId: 3 };
  nav.onCommitted.fire({ ...base, frameId: 4, url: 'https://a.fr/' }); // not expected yet: not ours
  expect(url).not.toHaveBeenCalled();
  w.expect('https://a.fr/');
  nav.onBeforeNavigate.fire({ ...base, tabId: 8, frameId: 9, url: 'https://a.fr/' }); // another tab
  nav.onBeforeNavigate.fire({ ...base, frameId: 4, url: 'https://a.fr/' });
  nav.onCommitted.fire({ ...base, frameId: 4, url: 'https://a.fr/' });
  nav.onCommitted.fire({ tabId: 7, parentFrameId: 4, frameId: 5, url: 'https://ads.example/' }); // inside the site
  nav.onBeforeNavigate.fire({ ...base, frameId: 4, url: 'https://a.fr/page' });
  nav.onCommitted.fire({ ...base, frameId: 4, url: 'https://a.fr/page' });
  nav.onHistoryStateUpdated.fire({ ...base, frameId: 4, url: 'https://a.fr/page#2' });
  expect(url.mock.calls.map(c => c[0])).toEqual(['https://a.fr/', 'https://a.fr/page', 'https://a.fr/page#2']);
  // made again (Recharger, a new address): the new frame named the same way, the old one no longer followed
  w.expect('https://refuse.example/');
  nav.onBeforeNavigate.fire({ ...base, frameId: 6, url: 'https://refuse.example/' });
  nav.onErrorOccurred.fire({
    ...base,
    frameId: 6,
    url: 'https://refuse.example/',
    error: 'net::ERR_BLOCKED_BY_RESPONSE',
  });
  nav.onCommitted.fire({ ...base, frameId: 4, url: 'https://a.fr/old' });
  expect(error).toHaveBeenCalledWith('refused', 'https://refuse.example/', 'net::ERR_BLOCKED_BY_RESPONSE');
  expect(url).toHaveBeenCalledTimes(3);
  w.stop();
  expect(nav.onCommitted.size()).toBe(0);
});
