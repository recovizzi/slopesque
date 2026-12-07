// @vitest-environment happy-dom
// The device's storage (ext.ts deviceArea), on a page (localStorage) and in the extension (chrome.storage.local): the
// same JSON values under the same keys, followed when they change elsewhere.
import { afterEach, expect, test, vi } from 'vitest';
import { deviceArea } from './ext';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

test('on a page: JSON in localStorage, none kept is null, a broken value fails the read', async () => {
  expect(await deviceArea.get('slp-device')).toBeNull();
  await deviceArea.set('slp-device', { server: 's', recent: ['A'] });
  expect(localStorage.getItem('slp-device')).toBe('{"server":"s","recent":["A"]}');
  expect(await deviceArea.get('slp-device')).toEqual({ server: 's', recent: ['A'] });
  localStorage.setItem('slp-device', '{broken');
  await expect(deviceArea.get('slp-device')).rejects.toThrow();
});

test('on a page: followed through the storage event of the other tabs, for its key only', () => {
  const take = vi.fn();
  const stop = deviceArea.follow('slp-sound', take);
  dispatchEvent(new StorageEvent('storage', { key: 'slp-sound', newValue: '{"volume":40}' }));
  dispatchEvent(new StorageEvent('storage', { key: 'slp-device', newValue: '{}' }));
  expect(take.mock.calls).toEqual([[{ volume: 40 }]]);
  stop();
  dispatchEvent(new StorageEvent('storage', { key: 'slp-sound', newValue: '{"volume":10}' }));
  expect(take).toHaveBeenCalledTimes(1);
});

test('in the extension: chrome.storage.local, followed through its onChanged for the local area and its key', async () => {
  const kept = new Map<string, unknown>([['slp-device', { server: 'x' }]]);
  const listeners: ((c: Record<string, { newValue: unknown }>, area: string) => void)[] = [];
  vi.stubGlobal('chrome', {
    storage: {
      local: {
        get: (d: Record<string, unknown>) =>
          Promise.resolve(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, kept.get(k) ?? v]))),
        set: (o: Record<string, unknown>) =>
          Promise.resolve(void Object.entries(o).forEach(([k, v]) => kept.set(k, v))),
      },
      onChanged: {
        addListener: (f: (typeof listeners)[number]) => void listeners.push(f),
        removeListener: (f: (typeof listeners)[number]) => void listeners.splice(listeners.indexOf(f), 1),
      },
    },
  });
  expect(await deviceArea.get('slp-device')).toEqual({ server: 'x' });
  expect(await deviceArea.get('slp-sound')).toBeNull();
  await deviceArea.set('slp-sound', { volume: 5 });
  expect(kept.get('slp-sound')).toEqual({ volume: 5 });
  expect(localStorage.getItem('slp-sound')).toBeNull();
  const take = vi.fn();
  const stop = deviceArea.follow('slp-sound', take);
  listeners.forEach(f => f({ 'slp-sound': { newValue: { volume: 7 } } }, 'local'));
  listeners.forEach(f => f({ 'slp-sound': { newValue: { volume: 8 } } }, 'sync'));
  listeners.forEach(f => f({ 'slp-device': { newValue: {} } }, 'local'));
  expect(take.mock.calls).toEqual([[{ volume: 7 }]]);
  stop();
  expect(listeners).toHaveLength(0);
});
