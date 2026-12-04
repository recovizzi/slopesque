import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { makeZone } from '../layers.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import { applyEffects, defaultEffect, effectOf, removeEffect, setEffect, takesEffect } from './effects.js';
import { setLocked } from './layers.js';

const shadow = { kind: 'shadow' as const, dx: 2, dy: 3, blur: 8, colour: '#00000080' };
const blur = { kind: 'blur' as const, radius: 5 };
const gradient = { kind: 'gradient' as const, from: '#ff0000ff', to: '#0000ffff', angle: 45, radial: false };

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
});
