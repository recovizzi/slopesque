import { describe, expect, it } from 'vitest';
import { lowSize } from '../book/source.js';
import { dims } from '../test-support.js';
import { gpuBytes, lodPlan, texturesOf, type Level, type TextureKey } from './lod.js';

const MB = 1024 * 1024;
const bytes = (_: TextureKey, l: Level) =>
  l === 'full' ? gpuBytes(2048, 2048) : gpuBytes(lowSize({ w: 2048, h: 2048 }).w, 512);
const used = (plan: Map<TextureKey, Level>) => [...plan].reduce((n, [k, l]) => n + bytes(k, l), 0);

describe('the textures’ levels of detail', () => {
  it('the spread shown and its neighbours in full, the rest small', () => {
    const d = dims(12);
    const plan = lodPlan(d, 5, 256 * MB, bytes);
    for (const k of texturesOf(d, 5)) expect(plan.get(k)).toBe('full');
    expect(plan.get('p1')).toBe('low');
    expect(plan.size).toBe(2 * 12 + 2 + 3);
  });

  it('a 48-page book read from end to end in the panel never passes 128 MB', () => {
    const d = dims(24);
    for (let p = 0; p <= d.leaves; p++) {
      const plan = lodPlan(d, p, 128 * MB, bytes);
      expect(used(plan)).toBeLessThanOrEqual(128 * MB);
      for (const k of texturesOf(d, p)) expect(plan.has(k)).toBe(true);
    }
  });

  it('to page 100 of 120 and back: the memory comes back to where it started', () => {
    const d = dims(60);
    const start = used(lodPlan(d, 1, 256 * MB, bytes));
    expect(used(lodPlan(d, 51, 256 * MB, bytes))).toBeLessThanOrEqual(256 * MB);
    expect(used(lodPlan(d, 1, 256 * MB, bytes))).toBe(start);
  });
});
