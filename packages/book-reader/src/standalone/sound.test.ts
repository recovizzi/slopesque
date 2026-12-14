// @vitest-environment happy-dom
// The volume a reader chose, kept for the book (`localStorage`), and read back prudently.
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { EngineBook } from '../book/source.js';
import { flatHost, remembered } from './sound.js';

const book = { title: 'Pipo', author: 'Léa' } as EngineBook;

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('the reader’s volume', () => {
  test('read back for its book only, nothing when never set or unreadable', () => {
    expect(remembered(book)).toBeNull();
    localStorage.setItem('mph-sound:Pipo|Léa', JSON.stringify({ volume: 0.3, muted: true }));
    expect(remembered(book)).toEqual({ volume: 0.3, muted: true });
    expect(remembered({ ...book, title: 'Autre' })).toBeNull();
    localStorage.setItem('mph-sound:Pipo|Léa', '{"volume":"fort"}');
    expect(remembered(book)).toBeNull();
    localStorage.setItem('mph-sound:Pipo|Léa', '{oops');
    expect(remembered(book)).toBeNull();
  });
  test('no storage at all: nothing, no error', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    expect(remembered(book)).toBeNull();
  });
});

describe('the 2D reader as the audio’s host', () => {
  test('always arrived; its events go to its listeners', () => {
    const h = flatHost(() => [4, 5]);
    const seen: string[] = [];
    const off = h.on(e => seen.push(e.type));
    h.send({ type: 'place', slots: h.place() });
    off();
    h.send({ type: 'pause', fadeMs: 300 });
    expect(h.arrived).toBe(true);
    expect(seen).toEqual(['place']);
  });
});
