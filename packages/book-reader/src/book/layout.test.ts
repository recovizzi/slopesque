import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, stapledDims } from '../test-support.js';
import {
  leafCurls,
  leafSize,
  pageOfPosition,
  positionOfPage,
  sheetsBySide,
  spreadSlots,
  spreadView,
} from './layout.js';

describe('the book’s dimensions and spreads', () => {
  it('a square book: the page, the board overhanging it, a block never thinner than the minimum', () => {
    const d = dims(2);
    expect(d.W).toBeCloseTo(21.6);
    expect(d.boardW).toBeCloseTo(21.6 + 0.35);
    expect(d.block).toBeGreaterThanOrEqual(0.25);
    expect(d.leaves).toBe(4);
    expect(d.spine).toBeCloseTo(2 * d.tc + d.block + 0.1);
  });

  it('positions: closed, first spread (endpaper | 1), …, last spread (2n | endpaper), closed on its back', () => {
    const d = dims(6);
    expect(spreadView(d, 0).closed).toBe('front');
    expect(spreadView(d, 1)).toEqual({ closed: null, left: null, right: 1 });
    expect(spreadView(d, 4)).toEqual({ closed: null, left: 6, right: 7 });
    expect(spreadView(d, 7)).toEqual({ closed: null, left: 12, right: null });
    expect(spreadView(d, 8).closed).toBe('back');
    expect(spreadSlots(d, 0)).toEqual([0]);
    expect(spreadSlots(d, 8)).toEqual([13]);
  });

  it('#page-7 opens on spread 6–7; a page out of the book names nothing', () => {
    const d = dims(6);
    expect(positionOfPage(d, 7)).toBe(4);
    expect(positionOfPage(d, 6)).toBe(4);
    expect(positionOfPage(d, 99)).toBeNull();
    expect(positionOfPage(d, 0)).toBeNull();
    expect(pageOfPosition(d, 4)).toBe(6);
    expect(pageOfPosition(d, 1)).toBe(1);
  });

  it('the sheets on each side', () => {
    const d = dims(6);
    expect(sheetsBySide(d, 0)).toEqual({ left: 0, right: 6 });
    expect(sheetsBySide(d, 3)).toEqual({ left: 2, right: 4 });
    expect(sheetsBySide(d, 8)).toEqual({ left: 6, right: 0 });
  });

  it('a soft cover: covers the page’s size, a little heavier than a sheet, curling; no overhang, board or spine', () => {
    const d = stapledDims(6);
    expect(d.soft).toBe(true);
    expect([d.o, d.rc, d.hinge, d.wrap, d.wrapEdge]).toEqual([0, 0, 0, 0, 0]);
    expect([d.boardW, d.boardH]).toEqual([d.W, d.H]);
    expect(d.tc).toBe(Math.max(d.ts, DEFAULT_PRESET.softCover.thicknessCm));
    expect(d.tc).toBeLessThan(dims(6).tc / 5);
    expect(d.spine).toBeCloseTo(2 * d.tc + d.block);
    for (const leaf of [0, 3, d.leaves - 1]) {
      expect(leafCurls(d, leaf)).toBe(true);
      expect(leafSize(d, leaf)).toEqual({ w: d.W, h: d.H });
    }
    const hard = dims(6);
    expect([0, 3, hard.leaves - 1].map(l => leafCurls(hard, l))).toEqual([false, true, false]);
    // the same leaves and spreads as a hard cover
    expect(d.leaves).toBe(hard.leaves);
    expect(spreadView(d, 1)).toEqual(spreadView(hard, 1));
  });
});
