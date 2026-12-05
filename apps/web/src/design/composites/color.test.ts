// ColorPicker's colours (color.ts): the codes read and written, hue / saturation / value and back.
import { describe, expect, test } from 'vitest';
import { clampHsva, formatHex, hsvaHex, hsvaToRgba, parseHex, rgbaToHsva } from './color';

describe('codes', () => {
  test('3, 4, 6 or 8 digits, # optional, case ignored', () => {
    expect(parseHex('#ff8800')).toEqual({ r: 255, g: 136, b: 0, a: 1 });
    expect(parseHex('FF880080')).toEqual({ r: 255, g: 136, b: 0, a: 128 / 255 });
    expect(parseHex(' #f80 ')).toEqual({ r: 255, g: 136, b: 0, a: 1 });
    expect(parseHex('#f808')).toEqual({ r: 255, g: 136, b: 0, a: 136 / 255 });
  });
  test('anything else is no code', () => {
    for (const bad of ['', '#', '#ff', '#ff880', '#ff88000', '#ff8800zz', 'orange', '#ff8800ff0'])
      expect(parseHex(bad), bad).toBeNull();
  });
  test('written #rrggbbaa in lowercase, or #rrggbb', () => {
    expect(formatHex({ r: 255, g: 136, b: 0, a: 1 })).toBe('#ff8800ff');
    expect(formatHex({ r: 255, g: 136, b: 0, a: 0.5 }, false)).toBe('#ff8800');
    expect(formatHex({ r: 300, g: -4, b: 10.4, a: 0.5 })).toBe('#ff000a80');
  });
});

describe('hue, saturation, value', () => {
  test('an orange and back', () => {
    const c = rgbaToHsva({ r: 255, g: 136, b: 0, a: 1 });
    expect(Math.round(c.h)).toBe(32);
    expect(c.s).toBe(1);
    expect(c.v).toBe(1);
    expect(hsvaHex(c)).toBe('#ff8800ff');
  });
  test('the primaries, white, black, a grey', () => {
    expect(hsvaHex({ h: 0, s: 1, v: 1, a: 1 })).toBe('#ff0000ff');
    expect(hsvaHex({ h: 120, s: 1, v: 1, a: 1 })).toBe('#00ff00ff');
    expect(hsvaHex({ h: 240, s: 1, v: 1, a: 0 })).toBe('#0000ff00');
    expect(hsvaHex({ h: 200, s: 0, v: 1, a: 1 })).toBe('#ffffffff');
    expect(hsvaHex({ h: 200, s: 0.7, v: 0, a: 1 })).toBe('#000000ff');
    expect(rgbaToHsva({ r: 128, g: 128, b: 128, a: 1 })).toEqual({ h: 0, s: 0, v: 128 / 255, a: 1 });
  });
  test('every code survives the round trip', () => {
    for (let i = 0; i < 2000; i++) {
      const rgba = { r: (i * 37) % 256, g: (i * 91) % 256, b: (i * 13) % 256, a: 1 };
      expect(formatHex(hsvaToRgba(rgbaToHsva(rgba)))).toBe(formatHex(rgba));
    }
  });
  test('kept in bounds', () => {
    expect(clampHsva({ h: 400, s: -1, v: 2, a: 1.5 })).toEqual({ h: 360, s: 0, v: 1, a: 1 });
  });
});
