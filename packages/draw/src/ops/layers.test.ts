import { describe, expect, it } from 'vitest';
import { makeShape } from '../layers.js';
import { FULL_PROFILE } from '../profile.js';
import type { DrawDocument } from '../types.js';
import { blank, withRects } from '../test-support.js';
import {
  addLayer,
  duplicateLayers,
  lowerLayer,
  moveLayer,
  raiseLayer,
  removeLayers,
  renameLayer,
  setHidden,
  setLocked,
  setLockRatio,
  setOpacity,
  setTransform,
  translateLayers,
} from './layers.js';

const plusShape = (d: DrawDocument, shape: 'triangle' | 'heart' | 'bubble') => {
  const r = addLayer(d, makeShape(d, { shape, w: 10, h: 10, strokeWidth: 0 }, { x: 0, y: 0 }), FULL_PROFILE);
  if (!r.ok) throw new Error('added');
  return r.doc;
};
const names = (d: { layers: { name: string }[] }) => d.layers.map(l => l.name);

describe('adding layers', () => {
  it('names them in turn and puts them on top, or at an index', () => {
    const d = withRects(2);
    expect(names(d)).toEqual(['Rectangle 1', 'Rectangle 2']);
    const r = addLayer(
      d,
      makeShape(d, { shape: 'star', w: 10, h: 10, strokeWidth: 0 }, { x: 0, y: 0 }),
      FULL_PROFILE,
      0,
    );
    expect(r.ok && names(r.doc)).toEqual(['Étoile 1', 'Rectangle 1', 'Rectangle 2']);
  });

  it('names the new shapes: Triangle, Cœur, Bulle', () => {
    let d = withRects(0);
    for (const shape of ['triangle', 'heart', 'bubble'] as const) d = plusShape(d, shape);
    expect(names(d)).toEqual(['Triangle 1', 'Cœur 1', 'Bulle 1']);
  });

  it('refuses the 11th layer with the limit and the count, the document unchanged', () => {
    const d = withRects(10);
    const r = addLayer(d, makeShape(d, { shape: 'rect', w: 1, h: 1, strokeWidth: 0 }, { x: 0, y: 0 }), FULL_PROFILE);
    expect(r).toEqual({ ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } });
    const small = { ...FULL_PROFILE, limits: { ...FULL_PROFILE.limits, layers: 3 } };
    expect(
      addLayer(withRects(3), makeShape(d, { shape: 'rect', w: 1, h: 1, strokeWidth: 0 }, { x: 0, y: 0 }), small).ok,
    ).toBe(false);
  });

  it('shares structure: the other layers are the same objects', () => {
    const d = withRects(3);
    const r = addLayer(d, makeShape(d, { shape: 'ellipse', w: 1, h: 1, strokeWidth: 0 }, { x: 0, y: 0 }), FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect(r.doc.layers.slice(0, 3).every((l, i) => l === d.layers[i])).toBe(true);
    expect(r.doc.palette).toBe(d.palette);
    expect(r.doc.canvas).toBe(d.canvas);
  });
});

describe('the layer list', () => {
  it('removes, and gives the same document for unknown ids', () => {
    const d = withRects(3);
    expect(names(removeLayers(d, [d.layers[1].id]))).toEqual(['Rectangle 1', 'Rectangle 3']);
    expect(removeLayers(d, ['nope'])).toBe(d);
  });

  it('duplicates just above each original, with new ids, or refuses when the copies do not fit', () => {
    const d = withRects(3);
    const r = duplicateLayers(d, [d.layers[2].id, d.layers[0].id], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect(names(r.doc)).toEqual([
      'Rectangle 1',
      'Rectangle 1 (copie)',
      'Rectangle 2',
      'Rectangle 3',
      'Rectangle 3 (copie)',
    ]);
    expect(r.ids).toEqual([r.doc.layers[4].id, r.doc.layers[1].id]);
    expect(new Set(r.doc.layers.map(l => l.id)).size).toBe(5);
    expect(r.doc.layers[1]).toMatchObject({ t: d.layers[0].t, kind: 'shape' });
    expect(
      duplicateLayers(
        withRects(9),
        withRects(9)
          .layers.slice(0, 2)
          .map(l => l.id),
        FULL_PROFILE,
      ).ok,
    ).toBe(true);
    const nine = withRects(9);
    expect(
      duplicateLayers(
        nine,
        nine.layers.slice(0, 2).map(l => l.id),
        FULL_PROFILE,
      ),
    ).toEqual({
      ok: false,
      refusal: { kind: 'layers', limit: 10, count: 9 },
    });
    expect(duplicateLayers(d, ['nope'], FULL_PROFILE)).toEqual({ ok: true, doc: d, ids: [] });
  });

  it('reorders to an index (clamped), up and down; no move gives the same document', () => {
    const d = withRects(3);
    const [a, b, c] = d.layers.map(l => l.id);
    expect(names(moveLayer(d, a, 2))).toEqual(['Rectangle 2', 'Rectangle 3', 'Rectangle 1']);
    expect(names(moveLayer(d, c, -5))).toEqual(['Rectangle 3', 'Rectangle 1', 'Rectangle 2']);
    expect(names(raiseLayer(d, b))).toEqual(['Rectangle 1', 'Rectangle 3', 'Rectangle 2']);
    expect(names(lowerLayer(d, b))).toEqual(['Rectangle 2', 'Rectangle 1', 'Rectangle 3']);
    expect(raiseLayer(d, c)).toBe(d);
    expect(lowerLayer(d, a)).toBe(d);
    expect(moveLayer(d, 'nope', 0)).toBe(d);
    const moved = moveLayer(d, a, 1);
    expect(moved.layers.every(l => d.layers.includes(l))).toBe(true);
  });

  it('renames (trimmed, 60 at most), refuses an empty name', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    expect(renameLayer(d, id, '  Lune  ').layers[0].name).toBe('Lune');
    expect(renameLayer(d, id, 'x'.repeat(80)).layers[0].name).toHaveLength(60);
    expect(renameLayer(d, id, '   ')).toBe(d);
    expect(renameLayer(d, id, 'Rectangle 1')).toBe(d);
  });

  it('hides, shows, locks and unlocks; only the touched layer is new', () => {
    const d = withRects(2);
    const id = d.layers[0].id;
    const h = setHidden(d, id, true);
    expect(h.layers[0].hidden).toBe(true);
    expect(h.layers[1]).toBe(d.layers[1]);
    expect(setHidden(h, id, false).layers[0].hidden).toBe(false);
    expect(setHidden(d, id, false)).toBe(d);
    const l = setLocked(d, id, true);
    expect(l.layers[0].locked).toBe(true);
    expect(setLocked(l, id, true)).toBe(l);
  });
});

describe('transforms', () => {
  it('sets part of the transform, keeps scales positive, ignores non-finite numbers', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const t = setTransform(d, id, { rotation: 30, scaleX: 0, flipY: true, x: Number.NaN });
    expect(t.layers[0].t).toMatchObject({ x: 100, rotation: 30, scaleX: 0.001, flipY: true });
    expect(setTransform(d, id, { x: 100 })).toBe(d);
  });

  it('a locked layer does not move, nor change its opacity', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    const locked = setLocked(d, id, true);
    expect(setTransform(locked, id, { x: 5 })).toBe(locked);
    expect(translateLayers(locked, [id], 1, 0)).toBe(locked);
    expect(setOpacity(locked, id, 0.5)).toBe(locked);
    expect(setHidden(locked, id, true).layers[0].hidden).toBe(true);
    expect(renameLayer(locked, id, 'Fond').layers[0].name).toBe('Fond');
  });

  it('moves layers by arrows, clamps the opacity, locks the ratio', () => {
    const d = withRects(2);
    const [a, b] = d.layers.map(l => l.id);
    const m = translateLayers(d, [a, b], 10, -1);
    expect(m.layers.map(l => [l.t.x, l.t.y])).toEqual([
      [110, 99],
      [210, 99],
    ]);
    expect(translateLayers(d, [a], 0, 0)).toBe(d);
    expect(setOpacity(d, a, 1.5)).toBe(d);
    expect(setOpacity(d, a, -1).layers[0].opacity).toBe(0);
    expect(setOpacity(d, a, Number.NaN)).toBe(d);
    expect(setLockRatio(d, a, true).layers[0].t.lockRatio).toBe(true);
    expect(setLockRatio(d, a, false)).toBe(d);
  });

  it('gives the same document for an unknown id', () => {
    const d = blank();
    expect(setTransform(d, 'x', { x: 1 })).toBe(d);
    expect(setHidden(d, 'x', true)).toBe(d);
  });
});
