// @vitest-environment happy-dom
// Is the panel on screen (openspec keep-panel-alive)? The extension's panel says it hid or showed its frame, over the
// extension's messaging; the frame only takes its own panel's word (the id in its address), from a content script of
// this extension. `away()`: the tab hidden or the panel hidden.
import { afterAll, beforeAll, expect, test, vi } from 'vitest';
import { away, followPanel, onAway, panelHidden } from './panel-shown';

type Listener = (m: unknown, sender: { id?: string; tab?: { id: number } }) => void;
const listeners = new Set<Listener>();
let tabHidden = false;
beforeAll(() => {
  vi.stubGlobal('chrome', {
    runtime: {
      id: 'ext-id',
      onMessage: {
        addListener: (f: Listener) => listeners.add(f),
        removeListener: (f: Listener) => listeners.delete(f),
      },
    },
  });
  history.replaceState(null, '', '/app/index.html?embed&panel=p42');
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => tabHidden });
});
afterAll(() => vi.unstubAllGlobals());

const say = (m: unknown, sender = { id: 'ext-id', tab: { id: 7 } }) => listeners.forEach(f => f(m, sender));
const kept = (on: boolean, panel = 'p42') => ({ type: 'slp-panel-state', panel, kept: on });

test('hidden and shown again by its own panel; another panel’s word, a page’s or a forged one: ignored', () => {
  const stop = followPanel();
  const heard = vi.fn();
  const off = onAway(heard);
  expect(away()).toBe(false);
  say(kept(true, 'other'));
  say(kept(true), { id: 'another-extension', tab: { id: 7 } });
  say(kept(true), { id: 'ext-id' } as never); // not from a tab
  say({ type: 'slp-panel-state', panel: 'p42', kept: 'yes' });
  expect(panelHidden()).toBe(false);
  expect(heard).not.toHaveBeenCalled();
  say(kept(true));
  expect(panelHidden() && away()).toBe(true);
  expect(heard).toHaveBeenCalledTimes(1);
  say(kept(true));
  expect(heard).toHaveBeenCalledTimes(1);
  say(kept(false));
  expect(away()).toBe(false);
  off();
  stop();
  expect(listeners.size).toBe(0);
});

test('the tab hidden: away too, heard', () => {
  const heard = vi.fn();
  const off = onAway(heard);
  tabHidden = true;
  document.dispatchEvent(new Event('visibilitychange'));
  expect(away()).toBe(true);
  expect(heard).toHaveBeenCalled();
  tabHidden = false;
  off();
});
