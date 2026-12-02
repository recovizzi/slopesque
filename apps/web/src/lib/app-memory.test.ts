import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  appsScope,
  clearMemory,
  loadOpenApps,
  memoryKey,
  readMemory,
  saveOpenApps,
  trySoon,
  writeMemory,
} from './app-memory';

const store = new Map<string, string>();
const storage = {
  get length() {
    return store.size;
  },
  key: (i: number) => [...store.keys()][i] ?? null,
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  removeItem: (k: string) => void store.delete(k),
};

describe('the apps kept on the device', () => {
  beforeEach(() => {
    store.clear();
    vi.stubGlobal('localStorage', storage);
  });
  afterEach(() => vi.unstubAllGlobals());

  test('a scope needs both the server and the account', () => {
    expect(appsScope('http://s', 'me')).toBe('http://s|me');
    expect(appsScope('', 'me')).toBe('');
    expect(appsScope('http://s', '')).toBe('');
  });
  test('the open apps are found again for their scope only', () => {
    saveOpenApps('s|me', { open: [{ id: 'poll', at: 1 }], active: 'poll' });
    expect(loadOpenApps('s|me')).toEqual({ open: [{ id: 'poll', at: 1 }], active: 'poll' });
    expect(loadOpenApps('s|other')).toBeNull();
  });
  test('a broken value reads as nothing', () => {
    store.set('slp-apps:s|me', '{oops');
    expect(loadOpenApps('s|me')).toBeNull();
  });
  test('the memory: per room or shared, cleared for one app in every room', () => {
    const shared = memoryKey('s|me', 'poll', null, 'draft'),
      inRoom = memoryKey('s|me', 'poll', 'ABCD-EFGH', 'draft'),
      other = memoryKey('s|me', 'draw', null, 'draft');
    expect(shared).not.toBe(inRoom);
    writeMemory(shared, { q: 'Où ?' });
    writeMemory(inRoom, 3);
    writeMemory(other, 'kept');
    expect(readMemory(shared)).toEqual({ q: 'Où ?' });
    expect(readMemory(inRoom)).toBe(3);
    expect(clearMemory('s|me', 'poll').sort()).toEqual([inRoom, shared].sort());
    expect(readMemory(shared)).toBeUndefined();
    expect(readMemory(inRoom)).toBeUndefined();
    expect(readMemory(other)).toBe('kept');
  });
  test('storage refused: nothing kept, nothing thrown', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('refused');
      },
      setItem: () => {
        throw new Error('refused');
      },
    });
    expect(loadOpenApps('s|me')).toBeNull();
    expect(() => saveOpenApps('s|me', {})).not.toThrow();
    expect(readMemory('k')).toBeUndefined();
    expect(() => writeMemory('k', 1)).not.toThrow();
    expect(clearMemory('s|me', 'poll')).toEqual([]);
    expect(trySoon()).toBe(false);
  });
  test('« Bientôt » apps openable only when the device says so (development build)', () => {
    expect(trySoon()).toBe(false);
    store.set('slp-apps-try-soon', '1');
    expect(trySoon()).toBe(true);
  });
});
