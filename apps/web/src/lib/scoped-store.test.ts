// @vitest-environment happy-dom
// The per-scope store on the device.
import { renderHook, act } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { scopedLocal } from './scoped-store';

const parse = (raw: unknown): number[] => (Array.isArray(raw) ? raw.filter(x => typeof x === 'number') : []);
let store = scopedLocal('t:', parse);
beforeEach(() => {
  localStorage.clear();
  store = scopedLocal('t:', parse);
  vi.restoreAllMocks();
});

test('reads what the device holds, the default when none or unreadable', () => {
  expect(store.read('a')).toEqual([]);
  localStorage.setItem('t:b', '[1,"x",2]');
  expect(store.read('b')).toEqual([1, 2]);
  localStorage.setItem('t:c', '{broken');
  expect(store.load('c')).toEqual([]);
});

test('saves under key + scope, byte for byte JSON', () => {
  store.save('a', [3]);
  expect(localStorage.getItem('t:a')).toBe('[3]');
  expect(store.read('a')).toEqual([3]);
});

test('a refused write keeps the value in memory', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('full', 'QuotaExceededError');
  });
  store.save('a', [1]);
  expect(store.read('a')).toEqual([1]);
});

test('an empty scope is not written when the scope is needed', () => {
  const needing = scopedLocal('n:', parse, { needsScope: true });
  needing.save('', [1]);
  expect(localStorage.getItem('n:')).toBeNull();
  expect(needing.read('')).toEqual([1]);
  store.save('', [2]);
  expect(localStorage.getItem('t:')).toBe('[2]');
});

test('use follows a save, reset forgets the cache', () => {
  const { result } = renderHook(() => useSyncExternalStore(store.subscribe, () => store.read('a')));
  expect(result.current).toEqual([]);
  act(() => store.save('a', [5]));
  expect(result.current).toEqual([5]);
  localStorage.setItem('t:a', '[9]');
  store.reset();
  expect(store.read('a')).toEqual([9]);
});
