import { describe, expect, it } from 'vitest';
import { deltaE2000, hexRgb, rgbLab } from './colour.js';

const lab = ([L, a, b]: [number, number, number]) => ({ L, a, b });

describe('colour difference', () => {
  it('CIEDE2000 gives the reference values (Sharma, Wu, Dalal 2005)', () => {
    const pairs: [[number, number, number], [number, number, number], number][] = [
      [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
      [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
      [[50, 0, 0], [50, -1, 2], 2.3669],
      [[50, 2.49, -0.001], [50, -2.49, 0.0011], 7.2195],
      [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
      [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
      [[90.9257, -0.5406, -0.9208], [88.6381, -0.8985, -0.7239], 1.5381],
      [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082],
    ];
    for (const [p, q, want] of pairs) {
      const [a, b] = [lab(p), lab(q)];
      expect(deltaE2000(a, b)).toBeCloseTo(want, 3);
      expect(deltaE2000(b, a)).toBeCloseTo(want, 3);
    }
  });

  it('sRGB to CIELAB: white, black, a known red', () => {
    const white = rgbLab(hexRgb('#ffffff'));
    expect(white.L).toBeCloseTo(100, 2);
    expect(Math.abs(white.a) + Math.abs(white.b)).toBeLessThan(0.01);
    expect(rgbLab(hexRgb('#000000')).L).toBeCloseTo(0, 5);
    const red = rgbLab(hexRgb('#ff0000'));
    expect(red.L).toBeCloseTo(53.24, 1);
    expect(red.a).toBeCloseTo(80.09, 1);
    expect(red.b).toBeCloseTo(67.2, 1);
  });

  it('a colour against itself: 0', () => {
    const c = rgbLab(hexRgb('#2a9d8f'));
    expect(deltaE2000(c, c)).toBe(0);
  });
});
