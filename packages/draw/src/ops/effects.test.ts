import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { makeZone } from '../layers.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import { GRAIN_TILE, faintestPaint, grainNoise } from '../geometry/effects.js';
import { applyEffects, defaultEffect, effectOf, removeEffect, setEffect, takesEffect } from './effects.js';
import { setLocked } from './layers.js';

const shadow = { kind: 'shadow' as const, dx: 2, dy: 3, blur: 8, colour: '#00000080' };
const blur = { kind: 'blur' as const, radius: 5 };
const gradient = { kind: 'gradient' as const, from: '#ff0000ff', to: '#0000ffff', angle: 45, radial: false };
const glass = { kind: 'glass' as const, blur: 12 };
const grain = { kind: 'grain' as const, amount: 0.4, size: 3 };

describe('the effects of layers', () => {
  it('sets an effect on the chosen layers only, the others shared', () => {
    const d = withRects(3);
    const [a, b, c] = d.layers.map(l => l.id);
    const next = setEffect(d, [a, c], shadow);
    expect(next.layers[0].effects).toEqual([shadow]);
    expect(next.layers[1]).toBe(d.layers[1]);
    expect(next.layers[2].effects).toEqual([shadow]);
    expect(setEffect(next, [a, c], { ...shadow })).toBe(next);
    expect(setEffect(next, [b], shadow).layers[1].effects).toEqual([shadow]);
  });

  it('keeps one effect of a kind, in the painting order: gradient, blur, shadow', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    let next = setEffect(setEffect(setEffect(d, [id], shadow), [id], blur), [id], gradient);
    expect(next.layers[0].effects.map(e => e.kind)).toEqual(['gradient', 'blur', 'shadow']);
    next = setEffect(next, [id], { ...blur, radius: 9 });
    expect(next.layers[0].effects).toEqual([gradient, { kind: 'blur', radius: 9 }, shadow]);
    expect(effectOf(next.layers[0], 'blur')?.radius).toBe(9);
    expect(parseDocument(next).ok).toBe(true);
  });

  it('takes an effect off, the same document when there is none', () => {
    const d = withRects(2);
    const [a, b] = d.layers.map(l => l.id);
    const next = setEffect(setEffect(d, [a, b], shadow), [a], blur);
    const off = removeEffect(next, [a, b], 'shadow');
    expect(off.layers[0].effects).toEqual([blur]);
    expect(off.layers[1].effects).toEqual([]);
    expect(removeEffect(off, [b], 'shadow')).toBe(off);
    expect(effectOf(off.layers[1], 'shadow')).toBeUndefined();
  });

  it('leaves locked layers, a gradient on an image, any effect on a blurring zone', () => {
    let d = withImage(withRects(1), 'a', 10);
    d = plus(d, makeZone(d, { shape: 'rect', w: 40, h: 40, mode: 'blur', amount: 8 }, { x: 10, y: 10 }));
    const [rect, image, zone] = d.layers;
    expect(takesEffect(image, 'gradient')).toBe(false);
    expect(takesEffect(image, 'shadow')).toBe(true);
    expect(takesEffect(zone, 'blur')).toBe(false);
    const ids = d.layers.map(l => l.id);
    const next = setEffect(setEffect(d, ids, gradient), ids, shadow);
    expect(next.layers[0].effects).toEqual([gradient, shadow]);
    expect(next.layers[1].effects).toEqual([shadow]);
    expect(next.layers[2]).toBe(zone);
    const locked = setLocked(d, rect.id, true);
    expect(setEffect(locked, [rect.id], blur)).toBe(locked);
    expect(removeEffect(setLocked(next, rect.id, true), [rect.id], 'shadow').layers[0].effects).toHaveLength(2);
  });

  it('applies the advanced colour’s effects in one change: on, off, untouched', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const start = setEffect(setEffect(d, [id], blur), [id], shadow);
    const next = applyEffects(start, [id], { gradient, shadow: null });
    expect(next.layers[0].effects).toEqual([gradient, blur]);
    expect(applyEffects(next, [id], { gradient, shadow: null })).toBe(next);
    expect(applyEffects(next, [id], {})).toBe(next);
  });

  it('starts a new effect from the palette: the gradient from the primary to the secondary', () => {
    const p = blank().palette;
    expect(defaultEffect('gradient', p)).toMatchObject({ from: p.primary, to: p.secondary, radial: false });
    expect(defaultEffect('shadow', p).kind).toBe('shadow');
    expect(defaultEffect('blur', p).radius).toBeGreaterThan(0);
  });

  it('puts a glass under the paints and a grain over them, in the painting order', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const next = applyEffects(d, [id], { shadow, grain, blur, glass, gradient });
    expect(next.layers[0].effects.map(e => e.kind)).toEqual(['glass', 'gradient', 'grain', 'blur', 'shadow']);
    expect(parseDocument(next).ok).toBe(true);
    const p = blank().palette;
    expect(defaultEffect('glass', p).blur).toBeGreaterThan(0);
    expect(defaultEffect('grain', p)).toMatchObject({ kind: 'grain', size: 2 });
  });

  it('a glass on what has paints only, a grain anywhere but on a blurring zone', () => {
    let d = withImage(withRects(1), 'a', 10);
    d = plus(d, makeZone(d, { shape: 'rect', w: 40, h: 40, mode: 'blur', amount: 8 }, { x: 10, y: 10 }));
    const [rect, image, zone] = d.layers;
    expect([takesEffect(rect, 'glass'), takesEffect(image, 'glass'), takesEffect(zone, 'glass')]).toEqual([
      true,
      false,
      false,
    ]);
    expect([takesEffect(rect, 'grain'), takesEffect(image, 'grain'), takesEffect(zone, 'grain')]).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('refuses a glass or a grain out of their ranges; an older document without them stays valid', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    expect(parseDocument(setEffect(d, [id], { ...grain, amount: 1.5 })).ok).toBe(false);
    expect(parseDocument(setEffect(d, [id], { ...grain, size: 0 })).ok).toBe(false);
    expect(parseDocument(setEffect(d, [id], { ...glass, blur: -1 })).ok).toBe(false);
    expect(parseDocument(setEffect(setEffect(d, [id], shadow), [id], blur)).ok).toBe(true);
  });

  it('knows the faintest paint a layer shows (where its glass covers whole)', () => {
    const rect = withRects(1).layers[0];
    if (rect.kind !== 'shape') throw new Error('a shape');
    const white40 = { ...rect, fill: '#ffffff66', stroke: null };
    expect(faintestPaint(white40)).toBeCloseTo(0.4, 2);
    const outlined = {
      ...white40,
      stroke: { paint: '#00000033', width: 2, join: 'round' as const, cap: 'round' as const },
    };
    expect(faintestPaint(outlined)).toBeCloseTo(0.2, 2);
    expect(faintestPaint({ ...outlined, stroke: { ...outlined.stroke, width: 0 } })).toBeCloseTo(0.4, 2);
    expect(faintestPaint({ ...white40, fill: '#ffffff00', stroke: null })).toBe(1);
    expect(faintestPaint({ ...white40, effects: [{ ...gradient, from: '#ff00001a' }] })).toBeCloseTo(0.1, 2);
  });

  it('makes the same grain every time: white or black grains, of every opacity', () => {
    const a = grainNoise();
    expect(a).toHaveLength(GRAIN_TILE * GRAIN_TILE * 4);
    expect(grainNoise()).toEqual(a);
    const greys = new Set<number>();
    const alphas: number[] = [];
    for (let i = 0; i < a.length; i += 4) {
      expect(a[i]).toBe(a[i + 1]);
      expect(a[i]).toBe(a[i + 2]);
      greys.add(a[i]);
      alphas.push(a[i + 3]);
    }
    expect([...greys].sort()).toEqual([0, 255]);
    const mean = alphas.reduce((x, y) => x + y, 0) / alphas.length;
    expect(mean).toBeGreaterThan(110);
    expect(mean).toBeLessThan(145);
  });
});
