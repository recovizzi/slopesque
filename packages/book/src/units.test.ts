import { describe, expect, it } from 'vitest';
import { mm, MM_PER_PT, PRINT_DPI, PT_PER_MM, PX_PER_MM, PX_PER_PT, px, pxRect } from './units.js';

describe('units', () => {
  it('has 300 dpi: 11.811 px per millimetre', () => {
    expect(PRINT_DPI).toBe(300);
    expect(PX_PER_MM).toBeCloseTo(11.811, 3);
    expect(px(25.4)).toBeCloseTo(300, 9);
  });
  it('converts both ways', () => {
    expect(mm(px(216))).toBeCloseTo(216, 9);
    expect(px(0)).toBe(0);
    expect(mm(300)).toBeCloseTo(25.4, 9);
  });
  it('rounds the 216 mm square to 2551 px', () => {
    expect(Math.round(px(216))).toBe(2551);
  });
  it('has 72 points an inch: 25/6 px a point, 2.835 points a millimetre', () => {
    expect(PX_PER_PT).toBeCloseTo(25 / 6, 12);
    expect(PT_PER_MM).toBeCloseTo(2.8346, 4);
    expect(PT_PER_MM * MM_PER_PT).toBeCloseTo(1, 12);
  });
  it('turns a box in millimetres into pixels', () => {
    expect(pxRect({ x: 0, y: 25.4, w: 2.54, h: 254 })).toEqual({ x: 0, y: px(25.4), w: px(2.54), h: px(254) });
    expect(pxRect({ x: 0, y: 25.4, w: 2.54, h: 254 }).h).toBeCloseTo(3000, 9);
  });
});
