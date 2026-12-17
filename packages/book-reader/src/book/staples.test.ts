// A stapled book's staples (R2B-03), pure: their heights along the fold, the centre spread, when they show.
import { describe, expect, it } from 'vitest';
import { STAPLES } from '@slopesque/book';
import { dims, softDims } from '../test-support.js';
import { centreSpread, insideZ, outsidePlace, stapleHeights, staplesShown } from './staples.js';

describe('the staples’ placement', () => {
  it('two by default, at a quarter and three quarters of the height', () => {
    expect(stapleHeights(20, STAPLES)).toEqual([-5, 5]);
    expect(stapleHeights(20, { count: 3, inset: 0.2 })).toEqual([-6, 0, 6]);
    expect(stapleHeights(20, { count: 1, inset: 0.25 })).toEqual([0]);
    expect(stapleHeights(20, { count: 0, inset: 0.25 })).toEqual([]);
  });

  it('the centre spread: the middle of the book, its two pages one folded sheet’s', () => {
    // 6 sheets (12 pages): pages 6 | 7, after the front cover and three sheets
    expect(centreSpread(softDims(6))).toBe(4);
    expect(centreSpread(softDims(2))).toBe(2);
    expect(centreSpread(softDims(5))).toBe(3);
  });
});

describe('when the staples show', () => {
  const d = softDims(6);
  it('the legs at the centre spread only, none of its two leaves turning', () => {
    expect(staplesShown(d, 4, [])).toEqual({ inside: true, outside: false });
    for (const left of [1, 2, 3, 5, 7]) expect(staplesShown(d, left, []).inside).toBe(false);
    expect(staplesShown(d, 4, [4]).inside).toBe(false);
    expect(staplesShown(d, 4, [3]).inside).toBe(false);
    // another leaf turning far from them (several turns at once): still there
    expect(staplesShown(d, 4, [6]).inside).toBe(true);
  });

  it('the crowns on the closed book only, on its cover or its back cover', () => {
    expect(staplesShown(d, 0, []).outside).toBe(true);
    expect(staplesShown(d, d.leaves, []).outside).toBe(true);
    expect(staplesShown(d, 1, []).outside).toBe(false);
    expect(outsidePlace(d, 0)).toEqual({ out: -1, z: d.pivot });
    expect(outsidePlace(d, d.leaves).out).toBe(1);
  });

  it('never for a hard cover', () => {
    const hard = dims(6);
    expect(staplesShown(hard, centreSpread(hard), [])).toEqual({ inside: false, outside: false });
    expect(staplesShown(hard, 0, []).outside).toBe(false);
  });

  it('the legs lie on the centre spread’s binding, where its pages meet', () => {
    expect(insideZ(d, { left: 3, right: 3 })).toBeCloseTo(d.tc + 3 * d.ts);
    expect(insideZ(d, { left: 2, right: 3 })).toBeCloseTo(d.tc + 2 * d.ts);
  });
});
