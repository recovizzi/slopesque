// The cache bounded in pixels (the compositions' pictures): least recently used first out, never one read within the
// hold window (a playback longer than the budget keeps what fits), nothing larger than the budget, entries let go.
import { describe, expect, test } from 'vitest';
import { PixelLru } from './pixel-lru';

function lru(budget = 100, hold = 1000) {
  let t = 0;
  const gone: string[] = [];
  const cache = new PixelLru<string, string>(
    budget,
    hold,
    v => void gone.push(v),
    () => t,
  );
  return { cache, gone, at: (ms: number) => void (t = ms) };
}

describe('PixelLru', () => {
  test('keeps within its budget, the least recently used out first (once past the hold window)', () => {
    const { cache, gone, at } = lru();
    expect(cache.set('a', 'A', 40)).toBe(true);
    at(10);
    expect(cache.set('b', 'B', 40)).toBe(true);
    at(20);
    expect(cache.get('a')).toBe('A'); // a: now the most recent
    at(5000);
    expect(cache.set('c', 'C', 40)).toBe(true);
    expect(gone).toEqual(['B']);
    expect([cache.get('a'), cache.get('b'), cache.get('c')]).toEqual(['A', undefined, 'C']);
    expect(cache.pixels).toBe(80);
    expect(cache.length).toBe(2);
  });

  test('pictures read lately are not chased: the new one is not kept', () => {
    const { cache, gone, at } = lru();
    cache.set('a', 'A', 60);
    at(500);
    expect(cache.set('b', 'B', 60)).toBe(false);
    expect(gone).toEqual([]);
    expect(cache.get('a')).toBe('A');
  });

  test('nothing larger than the budget; the same key replaced; deleteWhere and clear let go', () => {
    const { cache, gone } = lru();
    expect(cache.set('big', 'BIG', 101)).toBe(false);
    cache.set('a', 'A1', 10);
    cache.set('a', 'A2', 20);
    expect(cache.pixels).toBe(20);
    cache.set('b', 'B', 30);
    cache.deleteWhere(v => v === 'B');
    expect(gone).toEqual(['A1', 'B']);
    cache.clear();
    expect(gone).toEqual(['A1', 'B', 'A2']);
    expect(cache.pixels).toBe(0);
  });
});
