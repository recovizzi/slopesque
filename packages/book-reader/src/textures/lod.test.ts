import { describe, expect, it } from 'vitest';
import { lowSize } from '@slopesque/book/reader-rules';
import { dims, perfectDims, stapledDims } from '../test-support.js';
import {
  allTextures,
  dressing,
  fullScale,
  gpuBytes,
  keptDressing,
  lodPlan,
  scaledSize,
  seenAt,
  texturesOf,
  withinTurn,
} from './lod.js';
import type { Level, TextureKey } from './keys.js';

const MB = 1024 * 1024;
const bytes = (_: TextureKey, l: Level) =>
  l === 'full' ? gpuBytes(2048, 2048) : gpuBytes(lowSize({ w: 2048, h: 2048 }).w, 512);
const used = (plan: Map<TextureKey, Level>) => [...plan].reduce((n, [k, l]) => n + bytes(k, l), 0);

describe('the textures’ levels of detail', () => {
  it('the spread shown and its neighbours in full, the rest small', () => {
    const d = dims(12);
    const plan = lodPlan(d, 5, 256 * MB, bytes);
    for (const p of [4, 5, 6]) for (const k of texturesOf(d, p)) expect(plan.get(k)).toBe('full');
    expect(plan.get('p1')).toBe('low');
    expect(lodPlan(d, 5, 1024 * MB, bytes).size).toBe(2 * 12 + 2 + 3);
  });

  it('the covers, the spine and the endpapers kept in full at every position: never released, never sent again', () => {
    const d = dims(12);
    const kept = keptDressing(d, 256 * MB, bytes);
    expect(kept).toEqual(dressing(d));
    for (let p = 0; p <= d.leaves; p++) {
      const plan = lodPlan(d, p, 256 * MB, bytes, kept);
      for (const k of kept) expect(plan.get(k), `${k} at ${p}`).toBe('full');
      expect(used(plan)).toBeLessThanOrEqual(256 * MB);
    }
  });

  it('what one turn can show in full at every position — the spread just left, an endpaper, a first or last page —, within the budget', () => {
    const books = [dims, stapledDims, perfectDims];
    for (const make of books)
      for (const sheets of [6, 24, 60])
        for (const budget of [128, 256])
          for (const side of [2048, 3072]) {
            const d = make(sheets);
            const sizeOf = (_: TextureKey, l: Level) =>
              l === 'full' ? { w: side, h: side } : lowSize({ w: side, h: side });
            const k = fullScale(d, budget * MB, sizeOf);
            const at = (key: TextureKey, l: Level) => {
              const s = l === 'full' ? scaledSize(sizeOf(key, l), k) : sizeOf(key, l);
              return gpuBytes(s.w, s.h);
            };
            const kept = keptDressing(d, budget * MB, at);
            for (let p = 0; p <= d.leaves; p++) {
              const plan = lodPlan(d, p, budget * MB, at, kept);
              const where = `${d.soft ? 'soft' : 'hard'} ${sheets} sheets, ${budget} MB, ${side} px, at ${p}`;
              for (const key of withinTurn(d, p)) expect(plan.get(key), `${key}: ${where}`).toBe('full');
              for (const key of kept) expect(plan.get(key), `${key}: ${where}`).toBe('full');
              const used = [...plan].reduce((n, [key, l]) => n + at(key, l), 0);
              expect(used, where).toBeLessThanOrEqual(budget * MB);
            }
          }
  });

  it('the full pictures decoded smaller only when the budget cannot hold one turn at their own size', () => {
    const sizeOf = (side: number) => (_: TextureKey, l: Level) =>
      l === 'full' ? { w: side, h: side } : lowSize({ w: side, h: side });
    expect(fullScale(dims(12), 256 * MB, sizeOf(2048))).toBe(1);
    expect(fullScale(stapledDims(12), 256 * MB, sizeOf(2048))).toBe(1);
    const panel = fullScale(dims(12), 128 * MB, sizeOf(2048));
    expect(panel).toBeGreaterThan(0.8);
    expect(panel).toBeLessThan(0.9);
    expect(fullScale(dims(12), 256 * MB, sizeOf(3072))).toBeLessThan(1);
    expect(scaledSize({ w: 2048, h: 1000 }, 0.5)).toEqual({ w: 1024, h: 500 });
    expect(scaledSize({ w: 2048, h: 1000 }, 1)).toEqual({ w: 2048, h: 1000 });
  });

  it('what a position shows: a hard cover’s covers at every open spread (their wrap), a soft one’s only closed', () => {
    expect(seenAt(dims(6), 3)).toEqual(['p4', 'p5', 'p0', 'p13']);
    expect(seenAt(stapledDims(6), 3)).toEqual(['p4', 'p5']);
    expect(withinTurn(stapledDims(6), 2)).toEqual(['p2', 'p3', 'endpaper-front', 'p1', 'p4', 'p5']);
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

  it('a soft cover: no spine anywhere; its covers and their insides kept the same way', () => {
    const d = stapledDims(12);
    expect(texturesOf(d, 0)).toEqual(['p0', `p${2 * 12 + 1}`]);
    expect(dressing(d)).toEqual(['p0', `p${2 * 12 + 1}`, 'endpaper-front', 'endpaper-back']);
    expect(allTextures(d)).not.toContain('spine');
    const kept = keptDressing(d, 256 * MB, bytes);
    expect(kept).toEqual(dressing(d));
    for (let p = 0; p <= d.leaves; p++) {
      const plan = lodPlan(d, p, 256 * MB, bytes, kept);
      expect(plan.has('spine'), `spine at ${p}`).toBe(false);
      for (const k of kept) expect(plan.get(k), `${k} at ${p}`).toBe('full');
    }
    expect(lodPlan(d, 5, 1024 * MB, bytes).size).toBe(2 * 12 + 2 + 2);
  });
});
