// Colours on their way (add-draw-motion task 3.2; spec « Évolution : ce qui évolue »): OKLab, the alpha apart,
// premultiplied, « Aucune » as the colour transparent, outlines from nothing, exact ends, the gamut kept.
import { describe, expect, it } from 'vitest';
import { colourParts } from './colour.js';
import { fromOklab, mixColour, mixPaint, mixStroke, scaleAlpha, toOklab } from './colour-mix.js';
import type { Stroke } from './types.js';

const RED = '#ff0000ff';
const GREEN = '#00ff00ff';
const BLUE = '#0000ffff';

describe('mixing colours', () => {
  it('Rouge vers vert: the middle is a frank orange-yellow, never a grey brown', () => {
    const mid = colourParts(mixColour(RED, GREEN, 0.5));
    expect(mid.r).toBeGreaterThan(180);
    expect(mid.g).toBeGreaterThan(150);
    expect(mid.b).toBeLessThan(60);
    expect(mid.r - mid.b).toBeGreaterThan(150); // saturated: sRGB would give #808000, an olive brown
    expect(mid.a).toBe(1);
  });

  it('gives each end exactly', () => {
    expect(mixColour(RED, GREEN, 0)).toBe(RED);
    expect(mixColour(RED, GREEN, 1)).toBe(GREEN);
    expect(mixPaint(null, BLUE, 0)).toBeNull();
    expect(mixPaint(null, BLUE, 1)).toBe(BLUE);
    expect(mixPaint(null, null, 0.5)).toBeNull();
  });

  it('Une forme qui apparaît: « Aucune » to blue fades the blue in (no other hue on the way)', () => {
    const quarter = colourParts(mixPaint(null, BLUE, 0.25)!);
    expect(quarter).toMatchObject({ r: 0, g: 0, b: 255 });
    expect(quarter.a).toBeCloseTo(0.25, 2);
    expect(colourParts(mixPaint(RED, null, 0.5)!)).toMatchObject({ r: 255, g: 0, b: 0 });
  });

  it('premultiplies: a transparent colour does not pull its hidden hue', () => {
    const c = colourParts(mixColour('#ff000000', BLUE, 0.5));
    expect(c).toMatchObject({ r: 0, g: 0, b: 255 });
    expect(c.a).toBeCloseTo(0.5, 2);
    const both = mixColour('#ff000000', '#0000ff00', 0.5);
    expect(colourParts(both).a).toBe(0);
  });

  it('keeps the gamut and the alpha past the ends (« Rebond »)', () => {
    for (const e of [-0.2, 1.1, 1.3]) {
      const c = mixColour(RED, GREEN, e);
      expect(c).toMatch(/^#[0-9a-f]{8}$/);
    }
    expect(colourParts(mixColour('#ff000080', RED, 1.5)).a).toBe(1);
  });

  it('OKLab goes there and back', () => {
    for (const [r, g, b] of [
      [1, 0, 0],
      [0.2, 0.5, 0.9],
      [1, 1, 1],
    ]) {
      const [x, y, z] = fromOklab(toOklab(r, g, b));
      expect([x, y, z].map(v => Math.round(v * 1000))).toEqual([r, g, b].map(v => Math.round(v * 1000)));
    }
    expect(scaleAlpha(BLUE, 0.5)).toBe('#0000ff80');
    expect(scaleAlpha(BLUE, 1)).toBe(BLUE);
  });
});

describe('mixing outlines', () => {
  const thin: Stroke = { paint: RED, width: 2, join: 'round', cap: 'round' };
  const thick: Stroke = { paint: BLUE, width: 10, join: 'miter', cap: 'butt' };

  it('mixes the colour and the width, the join and the cap switching at the middle', () => {
    const a = mixStroke(thin, thick, 0.25)!;
    expect(a.width).toBeCloseTo(4, 9);
    expect([a.join, a.cap]).toEqual(['round', 'round']);
    const b = mixStroke(thin, thick, 0.5)!;
    expect([b.join, b.cap]).toEqual(['miter', 'butt']);
    expect(mixStroke(thin, thick, 0)).toBe(thin);
    expect(mixStroke(thin, thick, 1)).toBe(thick);
  });

  it('grows from nothing: the colour from alpha 0, the width from 0', () => {
    const s = mixStroke(null, thick, 0.5)!;
    expect(s.width).toBe(5);
    expect(colourParts(s.paint)).toMatchObject({ r: 0, g: 0, b: 255 });
    expect(colourParts(s.paint).a).toBeCloseTo(0.5, 2);
    expect(mixStroke(null, thick, 0)).toBeNull();
    expect(mixStroke(null, null, 0.5)).toBeNull();
    expect(mixStroke(thick, thick, 0.3)).toBe(thick);
    expect(mixStroke(thin, thick, -1)!.width).toBe(0);
  });
});
