import { describe, expect, it } from 'vitest';
import { lowSize } from '../book/source.js';
import { dims, softDims } from '../test-support.js';
import {
  allTextures,
  dressing,
  gpuBytes,
  keptDressing,
  lodPlan,
  texturesOf,
  type Level,
  type TextureKey,
} from './lod.js';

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

  it('in the panel, the dressing that fits beside the largest spread: the covers first, the same at every position', () => {
    const d = dims(24);
    const kept = keptDressing(d, 128 * MB, bytes);
    expect(kept.slice(0, 2)).toEqual(['p0', `p${2 * 24 + 1}`]);
    expect(kept.length).toBeLessThan(dressing(d).length);
    for (let p = 0; p <= d.leaves; p++)
      for (const k of kept) expect(lodPlan(d, p, 128 * MB, bytes, kept).get(k)).toBe('full');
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
    const d = softDims(12);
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
