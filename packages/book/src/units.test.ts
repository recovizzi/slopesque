import { describe, expect, it } from 'vitest';
import { mm, PX_PER_MM, px } from './units.js';

describe('units', () => {
  it('has 300 dpi: 11.811 px per millimetre', () => {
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
});
