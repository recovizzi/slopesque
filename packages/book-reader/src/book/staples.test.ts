// A stapled book's staples, pure: their heights along the fold, the centre spread, how much the legs
// show through a turn, where the crowns ride the fold.
import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, stapledDims } from '../test-support.js';
import { centreSpread, crownPlace, insideZ, LEGS_EASE, legsCover, stapleHeights } from './staples.js';

describe('the staples’ placement', () => {
  it('two by default, at a quarter and three quarters of the height', () => {
    expect(stapleHeights(20, DEFAULT_PRESET.staples)).toEqual([-5, 5]);
    expect(stapleHeights(20, { count: 3, inset: 0.2 })).toEqual([-6, 0, 6]);
    expect(stapleHeights(20, { count: 1, inset: 0.25 })).toEqual([0]);
    expect(stapleHeights(20, { count: 0, inset: 0.25 })).toEqual([]);
  });

  it('the centre spread: the middle of the book, its two pages one folded sheet’s', () => {
    // 6 sheets (12 pages): pages 6 | 7, after the front cover and three sheets
    expect(centreSpread(stapledDims(6))).toBe(4);
    expect(centreSpread(stapledDims(2))).toBe(2);
    expect(centreSpread(stapledDims(5))).toBe(3);
  });
});

describe('how much the legs show', () => {
  const d = stapledDims(6);
  const c = centreSpread(d);
  it('in view at the centre spread, under a leaf at rest anywhere else (the closed book too)', () => {
    expect(legsCover(d, c, [])).toBe(0);
    for (const left of [0, 1, 2, 3, 5, 7, d.leaves]) expect(legsCover(d, left, []), `at ${left}`).toBe(1);
  });

  it('a leaf turning off them lets them rise in its first part, one turning onto them sinks them in its last', () => {
    // onto the centre spread: the left page's leaf leaves the right side; back to it: the right page's leaves the left
    for (const [left, leaf, dir] of [
      [c - 1, c - 1, 1],
      [c + 1, c, -1],
    ] as const) {
      const cover = (p: number) => legsCover(d, left, [{ leaf, dir, p }]);
      expect(cover(0)).toBe(1);
      expect(cover(0.1)).toBeGreaterThan(0);
      expect(cover(0.1)).toBeLessThan(1);
      for (const p of [LEGS_EASE, 0.5, 0.9, 1]) expect(cover(p)).toBe(0);
    }
    // off the centre spread, each way: in view until the last part of the turn
    for (const [leaf, dir] of [
      [c, 1],
      [c - 1, -1],
    ] as const) {
      const cover = (p: number) => legsCover(d, c, [{ leaf, dir, p }]);
      for (const p of [0, 0.3, 0.5, 1 - LEGS_EASE]) expect(cover(p)).toBe(0);
      expect(cover(0.9)).toBeGreaterThan(0);
      expect(cover(1)).toBe(1);
    }
  });

  it('a leaf turning further on, the centre spread covered by another at rest: hidden', () => {
    expect(legsCover(d, c + 1, [{ leaf: c + 1, dir: 1, p: 0.5 }])).toBe(1);
    expect(legsCover(d, c - 1, [{ leaf: c - 2, dir: -1, p: 0.5 }])).toBe(1);
    // two turns at once onto the centre spread: the nearer one decides
    expect(
      legsCover(d, c - 2, [
        { leaf: c - 2, dir: 1, p: 0.9 },
        { leaf: c - 1, dir: 1, p: 0.5 },
      ]),
    ).toBe(0);
  });

  it('never for a hard cover', () => {
    const hard = dims(6);
    expect(legsCover(hard, centreSpread(hard), [])).toBe(1);
  });

  it('the legs lie on the binding where the two top pages meet, sunk into the paper as they are covered', () => {
    expect(insideZ(d, { left: 3, right: 3 })).toBeCloseTo(d.tc + 3 * d.ts);
    expect(insideZ(d, { left: 2, right: 3 })).toBeCloseTo(d.tc + 2 * d.ts);
    expect(insideZ(d, { left: 3, right: 3 }, 1, 0.04)).toBeCloseTo(d.tc + 3 * d.ts - 0.06);
  });

  it('the crowns on the fold’s apex, outward: toward −x on the cover, +x on the back cover', () => {
    expect(crownPlace(0, 2 * d.pivot, 0.04)).toEqual({ x: -(d.pivot + 0.02), z: d.pivot });
    expect(crownPlace(2 * d.pivot, 0, 0.04).x).toBeCloseTo(d.pivot + 0.02);
    expect(crownPlace(0, 0.5, 0)).toEqual({ x: -0.25, z: 0.25 });
  });
});
