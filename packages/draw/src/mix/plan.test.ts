import { describe, expect, it } from 'vitest';
import { layerBounds, unionRects } from '../geometry/bounds.js';
import { makeShape, makeText, makeVector } from '../layers.js';
import { addInkStroke } from '../ops/ink.js';
import { setHidden, setLocked, setOpacity, setTransform } from '../ops/layers.js';
import { addMaskStroke } from '../ops/mask.js';
import { FULL_PROFILE, type EditorProfile } from '../profile.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import type { DrawDocument, Layer, Path, Rect, Transform } from '../types.js';
import { shapePath } from '../geometry/shape-path.js';
import { animated, withText } from '../anim/test-support.js';
import { planMix, rasterBox, type MixPlan } from './plan.js';

const close = (a: Rect | null, b: Rect | null) => {
  expect(a && b).toBeTruthy();
  if (!a || !b) return;
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(a[k]).toBeCloseTo(b[k], 6);
};
const ids = (d: DrawDocument) => d.layers.map(l => l.id);
const turn = (d: DrawDocument, i: number, t: Partial<Transform>) => setTransform(d, d.layers[i].id, t);
const vectorOf = (p: MixPlan) => {
  if (p.kind !== 'vector') throw new Error(`not a vector: ${JSON.stringify(p)}`);
  return p.layer;
};
const effects = (d: DrawDocument, i: number, e: Layer['effects']): DrawDocument => ({
  ...d,
  layers: d.layers.map((l, k) => (k === i ? { ...l, effects: e } : l)),
});

/** A shape, a vector of two paths and an ink layer, each turned, scaled or flipped. */
function scene(): DrawDocument {
  let d = withRects(1);
  d = plus(d, makeShape(d, { shape: 'star', w: 80, h: 60, strokeWidth: 6 }, { x: 300, y: 200 }));
  const arc: Path = {
    id: 'b',
    subpaths: [
      {
        nodes: [
          { p: { x: -20, y: 0 }, in: null, out: { x: 10, y: -30 }, kind: 'corner' },
          { p: { x: 20, y: 0 }, in: { x: -10, y: -30 }, out: null, kind: 'corner' },
        ],
        closed: false,
      },
    ],
    fill: null,
    stroke: { paint: '#0000ffff', width: 4, join: 'round', cap: 'round' },
    rule: 'nonzero',
  };
  const square = shapePath(makeShape(d, { shape: 'rect', w: 30, h: 30, strokeWidth: 0 }, { x: 0, y: 0 }), 'a');
  d = plus(d, makeVector(d, [{ ...square, fill: '#ff0000ff' }, arc], { x: 500, y: 300 }));
  const r = addInkStroke(
    d,
    { pts: [600, 100, 640, 130, 680, 90, 700, 140], size: 10, colour: '#00ff00ff', smoothing: 0.5, thinning: 0.55 },
    { layer: null, fresh: false },
    FULL_PROFILE,
  );
  if (!r.ok) throw new Error('refused');
  d = r.doc;
  d = turn(d, 0, { rotation: 30, scaleX: 0.5, scaleY: 1.5 });
  d = turn(d, 1, { rotation: -70, scaleX: 1.3, scaleY: 1.3, flipX: true });
  d = turn(d, 2, { rotation: 120, scaleX: 0.8, scaleY: 2, flipY: true });
  d = turn(d, 3, { rotation: 15, scaleX: 1.7, scaleY: 1.7, flipX: true, flipY: true });
  return d;
}

describe('mixing into a vector', () => {
  it('makes one vector exactly where the sources were (rotations, scales, flips): the same box', () => {
    const d = scene();
    const before = unionRects(d.layers.map(l => layerBounds(l)));
    const v = vectorOf(planMix(d, ids(d), FULL_PROFILE));
    close(layerBounds(v), before);
    expect(v.t).toMatchObject({ rotation: 0, scaleX: 1, scaleY: 1, flipX: false, flipY: false });
  });

  it('keeps every source path with its own colours, bottom first, under new ids', () => {
    const d = scene();
    const v = vectorOf(planMix(d, ids(d), FULL_PROFILE));
    // rectangle, star, the vector's two paths, the ink stroke
    expect(v.items).toHaveLength(5);
    expect(v.items.map(p => p.fill)).toEqual(['#ffcc33ff', '#ffcc33ff', '#ff0000ff', null, '#00ff00ff']);
    expect(new Set(v.items.map(p => p.id)).size).toBe(5);
    expect(v.items.map(p => p.id)).not.toContain('a');
    expect(v.name).toBe('Vecteur 2');
  });

  it('turns a text into its outline when the editor gives it, else needs pixels', () => {
    let d = withRects(1);
    d = plus(
      d,
      makeText(d, { text: 'A', font: 'inter', size: 20, weight: 400, italic: false, align: 'left' }, { x: 50, y: 50 }),
    );
    expect(planMix(d, ids(d), FULL_PROFILE).kind).toBe('raster');
    const glyph = [{ nodes: [{ p: { x: 0, y: 0 }, in: null, out: null, kind: 'corner' as const }], closed: true }];
    const v = vectorOf(planMix(d, ids(d), FULL_PROFILE, { textPaths: () => glyph }));
    expect(v.items[1]).toMatchObject({ fill: d.layers[1].kind === 'text' ? d.layers[1].fill : '', subpaths: [{}] });
    expect(v.items[1].subpaths[0].nodes[0].p.x + v.t.x).toBeCloseTo(50, 9);
  });

  it('keeps a common opacity and shadow on the result', () => {
    let d = withRects(2);
    const shadow = [{ kind: 'shadow' as const, dx: 2, dy: 3, blur: 4, colour: '#00000080' }];
    d = effects(effects(d, 0, shadow), 1, shadow);
    d = setOpacity(setOpacity(d, d.layers[0].id, 0.5), d.layers[1].id, 0.5);
    const v = vectorOf(planMix(d, ids(d), FULL_PROFILE));
    expect(v.opacity).toBe(0.5);
    expect(v.effects).toEqual(shadow);
  });
});

describe('mixing into a picture', () => {
  const raster = (d: DrawDocument, profile: EditorProfile = FULL_PROFILE) => {
    const p = planMix(d, ids(d), profile);
    if (p.kind !== 'raster') throw new Error(`not raster: ${p.kind}`);
    return p.box;
  };

  it('with an image: the integer box around the rotated sources', () => {
    let d = withImage(withRects(1), 'a', 10);
    d = turn(d, 0, { rotation: 33, x: 100.3 });
    const box = raster(d);
    const r = unionRects(d.layers.map(l => layerBounds(l)));
    if (!r) throw new Error('empty');
    expect(box).toEqual({
      x: Math.floor(r.x),
      y: Math.floor(r.y),
      w: Math.ceil(r.x + r.w) - Math.floor(r.x),
      h: Math.ceil(r.y + r.h) - Math.floor(r.y),
    });
  });

  it('with an erased layer, a blur, a gradient, different opacities or effects', () => {
    const d = withRects(2);
    const [a, b] = ids(d);
    expect(raster(addMaskStroke(d, a, { op: 'erase', pts: [100, 100], size: 9, hardness: 1 }))).toBeTruthy();
    expect(
      planMix(addMaskStroke(d, a, { op: 'restore', pts: [100, 100], size: 9, hardness: 1 }), [a, b], FULL_PROFILE).kind,
    ).toBe('vector');
    const blurred = effects(d, 0, [{ kind: 'blur', radius: 4 }]);
    // the blur's reach is inside the box
    expect(raster(blurred).w).toBeGreaterThan((rasterBox(d.layers) ?? { w: Infinity }).w + 10);
    expect(
      raster(effects(d, 0, [{ kind: 'gradient', from: '#000000ff', to: '#ffffffff', angle: 0, radial: false }])),
    ).toBeTruthy();
    expect(raster(setOpacity(d, a, 0.4))).toBeTruthy();
    expect(raster(effects(d, 0, [{ kind: 'shadow', dx: 1, dy: 1, blur: 1, colour: '#000000ff' }]))).toBeTruthy();
  });

  it('with a glass or a grain (pixel effects, baked), in the box of the layers', () => {
    const d = withRects(2);
    const box = rasterBox(d.layers);
    for (const e of [
      { kind: 'glass' as const, blur: 10 },
      { kind: 'grain' as const, amount: 0.3, size: 2 },
    ]) {
      const both = effects(effects(d, 0, [e]), 1, [e]);
      expect(raster(both)).toEqual(box);
    }
  });

  it('when the profile allows pictures only', () => {
    const d = withRects(2);
    expect(raster(d, { ...FULL_PROFILE, mix: { vector: false, booleans: false, raster: true } })).toBeTruthy();
  });
});

describe('combining', () => {
  it('gives the sources on the canvas, bottom first', () => {
    const d = scene();
    const p = planMix(d, ids(d), FULL_PROFILE, { op: 'subtract' });
    if (p.kind !== 'boolean') throw new Error(p.kind);
    expect(p.op).toBe('subtract');
    expect(p.inputs.map(i => i.id)).toEqual(ids(d));
    expect(p.inputs[2].paths).toHaveLength(2);
    // on the canvas: the source's box
    const b = d.layers[0];
    close(
      layerBounds({
        ...b,
        kind: 'vector',
        items: p.inputs[0].paths,
        t: { ...b.t, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, flipX: false, flipY: false },
      }),
      layerBounds(b),
    );
  });

  it('takes vectors only, unerased, when the profile allows it', () => {
    const img = withImage(withRects(1), 'a', 10);
    expect(planMix(img, ids(img), FULL_PROFILE, { op: 'union' })).toEqual({ kind: 'refused', reason: 'vectors-only' });
    const d = withRects(2);
    const masked = addMaskStroke(d, d.layers[0].id, { op: 'erase', pts: [1, 1], size: 9, hardness: 1 });
    expect(planMix(masked, ids(d), FULL_PROFILE, { op: 'union' })).toEqual({ kind: 'refused', reason: 'vectors-only' });
    const none = { ...FULL_PROFILE, mix: { vector: true, booleans: false, raster: true } };
    expect(planMix(d, ids(d), none, { op: 'union' })).toEqual({ kind: 'refused', reason: 'disabled' });
  });
});

describe('a mix refused', () => {
  it('for fewer than two shown layers, a locked one, an animated one, different spans, or no way allowed', () => {
    const d = withRects(3);
    const [a, b, c] = ids(d);
    expect(planMix(d, [a], FULL_PROFILE)).toEqual({ kind: 'refused', reason: 'few' });
    expect(planMix(setHidden(d, b, true), [a, b], FULL_PROFILE)).toEqual({ kind: 'refused', reason: 'few' });
    expect(planMix(setLocked(d, c, true), [a, c], FULL_PROFILE)).toEqual({ kind: 'refused', reason: 'locked' });
    const spans = { ...d, layers: d.layers.map((l, i) => (i ? l : { ...l, span: { from: 'f1', to: 'f2' } })) };
    expect(planMix(spans, [a, b], FULL_PROFILE)).toEqual({ kind: 'refused', reason: 'spans' });
    const nothing = { ...FULL_PROFILE, mix: { vector: false, booleans: false, raster: false } };
    expect(planMix(d, [a, b], nothing)).toEqual({ kind: 'refused', reason: 'disabled' });
    const empty = plus(plus(blank(), makeVector(blank(), [], { x: 0, y: 0 })), makeVector(blank(), [], { x: 0, y: 0 }));
    expect(planMix(empty, ids(empty), FULL_PROFILE)).toEqual({ kind: 'refused', reason: 'empty' });
  });

  it('an animated layer is baked by « Mixer » (mix/bake.ts), refused by « Combiner »', () => {
    const d = withText(animated(3));
    expect(planMix(d, ids(d), FULL_PROFILE).kind).toBe('bake');
    expect(planMix(d, ids(d), FULL_PROFILE, { op: 'union' })).toEqual({ kind: 'refused', reason: 'frames' });
  });
});
