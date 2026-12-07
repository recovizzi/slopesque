import { describe, expect, it } from 'vitest';
import { layerBounds, layerCorners, rectCorners } from '../geometry/bounds.js';
import { applyMatrix, invertMatrix, layerMatrix, multiplyMatrix } from '../geometry/matrix.js';
import { makeFrames, makeZone } from '../layers.js';
import { setLocked, setOpacity, setTransform } from '../ops/layers.js';
import { addMaskStroke } from '../ops/mask.js';
import { FULL_PROFILE } from '../profile.js';
import type { RenderedAsset } from '../rendered.js';
import { blob, plus, withImage, withRects } from '../test-support.js';
import type { DrawDocument, Layer, Rect, Subpath } from '../types.js';
import { applyBoolean, applyPixelise, applyRasterMix, applyVectorMix, planPixelise } from './apply.js';
import { planMix } from './plan.js';
import { replaceLayers } from '../layer-update.js';

const names = (d: DrawDocument) => d.layers.map(l => l.name);
const asset = (w: number, h: number): RenderedAsset => ({
  id: blob('e'),
  meta: { mime: 'image/png', w, h, bytes: 1234 },
});
const square = (x: number, y: number, s: number): Subpath => ({
  nodes: [
    { p: { x, y }, in: null, out: null, kind: 'corner' },
    { p: { x: x + s, y }, in: null, out: null, kind: 'corner' },
    { p: { x: x + s, y: y + s }, in: null, out: null, kind: 'corner' },
  ],
  closed: true,
});

describe('the result in place of the sources', () => {
  it('goes where the topmost source was; the others stay in order', () => {
    const d = withRects(5);
    const [a, , c, , e] = d.layers;
    const n = replaceLayers(d, [a.id, c.id], { ...e, id: 'new', name: 'Mix' });
    expect(names(n)).toEqual(['Rectangle 2', 'Mix', 'Rectangle 4', 'Rectangle 5']);
    expect(n.layers[0]).toBe(d.layers[1]);
    expect(replaceLayers(d, ['nope'], e)).toBe(d);
  });

  it('a vector plan, applied', () => {
    const d = withRects(3);
    const ids = [d.layers[0].id, d.layers[1].id];
    const p = planMix(d, ids, FULL_PROFILE);
    if (p.kind !== 'vector') throw new Error(p.kind);
    const r = applyVectorMix(d, ids, p.layer);
    expect(names(r.doc)).toEqual(['Vecteur 1', 'Rectangle 3']);
    expect(r.id).toBe(p.layer.id);
  });
});

describe('a boolean applied', () => {
  it('is one path in the colours of the top layer, its opacity and effects, centred on itself', () => {
    let d = withRects(2);
    const [a, b] = d.layers.map(l => l.id);
    d = setOpacity(d, b, 0.7);
    const top = d.layers[1];
    const r = applyBoolean(d, [a, b], { subpaths: [square(100, 100, 40)], rule: 'evenodd' });
    expect(r.doc.layers).toHaveLength(1);
    const v = r.doc.layers[0];
    if (v.kind !== 'vector' || top.kind !== 'shape') throw new Error('kinds');
    expect(v.opacity).toBe(0.7);
    expect(v.items).toHaveLength(1);
    expect(v.items[0]).toMatchObject({ fill: top.fill, stroke: top.stroke, rule: 'evenodd' });
    expect(v.t).toMatchObject({ x: 120, y: 120, rotation: 0 });
    expect(v.items[0].subpaths[0].nodes[0].p).toEqual({ x: -20, y: -20 });
  });

  it('scales the top stroke to the canvas, and does nothing for an empty result', () => {
    let d = withRects(2);
    const [a, b] = d.layers.map(l => l.id);
    d = setTransform(d, b, { scaleX: 3, scaleY: 3 });
    const r = applyBoolean(d, [a, b], { subpaths: [square(0, 0, 10)], rule: 'nonzero' });
    const v = r.doc.layers[0];
    expect(v.kind === 'vector' && v.items[0].stroke?.width).toBe(6);
    expect(applyBoolean(d, [a, b], { subpaths: [], rule: 'nonzero' })).toEqual({ doc: d, id: null });
  });
});

describe('a picture mix applied', () => {
  it('puts the picture exactly on its box (pixels at any resolution), with its asset', () => {
    const d = withImage(withRects(1), 'a', 10);
    const ids = d.layers.map(l => l.id);
    const p = planMix(d, ids, FULL_PROFILE);
    if (p.kind !== 'raster') throw new Error(p.kind);
    const r = applyRasterMix(d, ids, { asset: asset(p.box.w * 2, p.box.h * 2), box: p.box });
    const img = r.doc.layers[0];
    expect(r.doc.layers).toHaveLength(1);
    expect(img.kind).toBe('image');
    expect(layerBounds(img)).toEqual(p.box);
    expect(img.t.lockRatio).toBe(true);
    expect(r.doc.assets[blob('e')]).toEqual({ mime: 'image/png', w: p.box.w * 2, h: p.box.h * 2, bytes: 1234 });
    expect(applyRasterMix(d, ids, { asset: asset(0, 3), box: p.box })).toEqual({ doc: d, id: null });
  });
});

/** The canvas corners of the picture, and where the straight box goes when given the layer's frame back. */
function pixelised(d: DrawDocument, id: string) {
  const plan = planPixelise(d, id, FULL_PROFILE);
  if (plan.kind !== 'raster') throw new Error(plan.reason);
  const before = d.layers.find(l => l.id === id) as Layer;
  const after = applyPixelise(d, id, { asset: asset(plan.box.w, plan.box.h), box: plan.box });
  const img = after.layers.find(l => l.id === id) as Layer;
  // straight canvas → the layer's frame: M · M0⁻¹
  const back = multiplyMatrix(layerMatrix(before.t), invertMatrix(layerMatrix(plan.t)));
  return { plan, before, img, expected: rectCorners(plan.box).map(p => applyMatrix(back, p)) };
}

describe('pixelising', () => {
  const cases: [string, Partial<Layer['t']>][] = [
    ['turned', { rotation: 30 }],
    ['turned and scaled', { rotation: -110, scaleX: 0.6, scaleY: 1.7, x: 133.3 }],
    ['flipped', { flipX: true, rotation: 12 }],
    ['flipped both ways', { flipX: true, flipY: true, rotation: 200, scaleX: 2 }],
  ];
  for (const [what, t] of cases)
    it(`keeps a ${what} layer in place: position, angle, size (its corners)`, () => {
      const d0 = withRects(2);
      const id = d0.layers[0].id;
      const { plan, img, before, expected } = pixelised(setTransform(d0, id, t), id);
      expect(plan.t).toMatchObject({ rotation: 0, flipX: false, flipY: false, scaleX: before.t.scaleX });
      expect(img.kind).toBe('image');
      expect(img.t).toMatchObject({ rotation: before.t.rotation, flipX: before.t.flipX, flipY: before.t.flipY });
      const corners = layerCorners(img);
      corners?.forEach((c, i) => {
        expect(c.x).toBeCloseTo(expected[i].x, 6);
        expect(c.y).toBeCloseTo(expected[i].y, 6);
      });
      // the box holds the layer: its centre within half a pixel of the layer's
      const b = layerBounds(img) as Rect;
      const was = layerBounds(before) as Rect;
      expect(b.x).toBeLessThanOrEqual(was.x + 1e-6);
      expect(b.x + b.w).toBeGreaterThanOrEqual(was.x + was.w - 1e-6);
    });

  it('keeps its id, name and span; bakes its mask, effects and opacity', () => {
    let d = withRects(1);
    const id = d.layers[0].id;
    d = addMaskStroke(setOpacity(d, id, 0.5), id, { op: 'erase', pts: [100, 100], size: 9, hardness: 1 });
    const { img } = pixelised(d, id);
    expect(img).toMatchObject({ id, name: 'Rectangle 1', opacity: 1, mask: [], effects: [], span: null });
  });

  it('is refused for a locked layer, an animated one, a zone, without pictures', () => {
    let d = withRects(1);
    const id = d.layers[0].id;
    d = plus(d, makeZone(d, { shape: 'rect', w: 9, h: 9, mode: 'blur', amount: 3 }, { x: 5, y: 5 }));
    d = plus(d, makeFrames(d, { w: 9, h: 9, source: null, cells: {} }, { x: 5, y: 5 }));
    const reason = (dd: DrawDocument, i: string, p = FULL_PROFILE) => {
      const r = planPixelise(dd, i, p);
      return r.kind === 'refused' ? r.reason : r.kind;
    };
    expect(reason(setLocked(d, id, true), id)).toBe('locked');
    expect(reason(d, d.layers[1].id)).toBe('zone');
    expect(reason(d, d.layers[2].id)).toBe('frames');
    expect(reason(d, id, { ...FULL_PROFILE, mix: { vector: true, booleans: true, raster: false } })).toBe('disabled');
    expect(reason(d, id)).toBe('raster');
    expect(
      applyPixelise(setLocked(d, id, true), id, { asset: asset(1, 1), box: { x: 0, y: 0, w: 1, h: 1 } }).layers[0].kind,
    ).toBe('shape');
  });
});
