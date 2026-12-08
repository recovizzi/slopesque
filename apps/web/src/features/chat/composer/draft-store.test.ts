import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DRAFT_KEEP_MS, loadDraft, saveDraft } from './draft-store';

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

describe('loadDraft / saveDraft', () => {
  beforeEach(() => {
    store.clear();
    vi.useFakeTimers({ now: new Date('2026-11-27T12:00:00Z') });
    vi.stubGlobal('localStorage', storage);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('nothing kept: an empty field', () => {
    expect(loadDraft('s', 'r', 'me')).toBe('');
  });
  test('what is written is found again, per server, room and player', () => {
    saveDraft('s', 'r', 'me', 'à tout à l’heure');
    expect(loadDraft('s', 'r', 'me')).toBe('à tout à l’heure');
    expect(loadDraft('s', 'other', 'me')).toBe('');
    expect(loadDraft('s', 'r', 'you')).toBe('');
    expect(loadDraft('other', 'r', 'me')).toBe('');
  });
  test('an empty field (a message sent) removes the entry', () => {
    saveDraft('s', 'r', 'me', 'salut');
    saveDraft('s', 'r', 'me', '');
    expect(loadDraft('s', 'r', 'me')).toBe('');
    expect(store.size).toBe(0);
  });
  test('kept a day after its last change, then gone from the device', () => {
    saveDraft('s', 'r', 'me', 'salut');
    vi.advanceTimersByTime(DRAFT_KEEP_MS - 60_000);
    expect(loadDraft('s', 'r', 'me')).toBe('salut');
    saveDraft('s', 'r', 'me', 'salut !'); // changed: its day starts again
    vi.advanceTimersByTime(DRAFT_KEEP_MS - 60_000);
    expect(loadDraft('s', 'r', 'me')).toBe('salut !');
    vi.advanceTimersByTime(60_000);
    expect(loadDraft('s', 'r', 'me')).toBe('');
    expect(store.size).toBe(0);
  });
  test("reading a room drops the other rooms' expired drafts, not the fresh ones nor other entries", () => {
    saveDraft('s', 'old', 'me', 'vieux');
    vi.advanceTimersByTime(DRAFT_KEEP_MS);
    saveDraft('s', 'new', 'me', 'neuf');
    store.set('slp-chat:s|r|me', '{}');
    expect(loadDraft('s', 'r', 'me')).toBe('');
    expect([...store.keys()].sort()).toEqual(['slp-chat:s|r|me', 'slp-draft:s|new|me']);
  });
  test('a broken entry is empty and dropped; a refused storage is silent', () => {
    store.set('slp-draft:s|r|me', '{nope');
    expect(loadDraft('s', 'r', 'me')).toBe('');
    expect(store.size).toBe(0);
    const refuse = () => {
      throw new Error('refused');
    };
    vi.stubGlobal('localStorage', { ...storage, key: refuse, getItem: refuse, setItem: refuse, removeItem: refuse });
    expect(loadDraft('s', 'r', 'me')).toBe('');
    expect(() => saveDraft('s', 'r', 'me', 'salut')).not.toThrow();
    expect(() => saveDraft('s', 'r', 'me', '')).not.toThrow();
  });
});
