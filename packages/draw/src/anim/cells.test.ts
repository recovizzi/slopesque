import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { layerMatrix, multiplyMatrix, type Matrix } from '../geometry/matrix.js';
import { makeInk, makeShape } from '../layers.js';
import { addLayer, setLocked, setTransform } from '../ops/layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blob } from '../test-support.js';
import type { Asset, DrawDocument, Layer, Transform } from '../types.js';
import {
  addedStamps,
  applyFlatten,
  cellsToFlatten,
  decomposeMatrix,
  FLATTEN_AT,
  intoLayerPlane,
  mixIntoFrames,
  restampFrames,
  stampFrames,
} from './cells.js';
import { duplicateFrames } from './frames.js';
import { frameRecipe } from './recipe.js';
import { animated, framesLayer, ids, withText } from './test-support.js';

const meta: Asset = { mime: 'image/png', w: 800, h: 800, bytes: 1000 };
const close = (m: Matrix, n: Matrix) => m.forEach((v, i) => expect(v).toBeCloseTo(n[i], 9));
const t = (p: Partial<Transform>): Transform => ({
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  flipX: false,
  flipY: false,
  lockRatio: false,
  ...p,
});
/** A rectangle under everything. */
function withRectBelow(d: DrawDocument): DrawDocument {
  const r = addLayer(
    d,
    makeShape(d, { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 100, y: 100 }),
    FULL_PROFILE,
    0,
  );
  if (!r.ok) throw new Error('refused');
  return r.doc;
}

describe('the local plane of an animated layer', () => {
  it('decomposes a matrix back into the transform that made it (flips as a vertical flip)', () => {
    for (const p of [
      t({ x: 3, y: -4, rotation: 30, scaleX: 2, scaleY: 0.5 }),
      t({ rotation: 200, scaleX: 1.5, scaleY: 1.5, flipX: true }),
      t({ x: 7, rotation: 90, flipY: true }),
    ])
      close(layerMatrix(decomposeMatrix(layerMatrix(p))), layerMatrix(p));
    expect(decomposeMatrix(layerMatrix(t({ rotation: 30 })), true)).toMatchObject({ lockRatio: true, flipX: false });
  });

  it('moves an element so that the layer’s transform puts it back where it was', () => {
    const d = setTransform(animated(1), framesLayer(animated(1)).id, {
      x: 300,
      y: 200,
      rotation: 40,
      scaleX: 0.5,
      scaleY: 0.5,
    });
    const text = withText(d, 420, 380).layers[1];
    const local = intoLayerPlane({ ...text, span: { from: 'a', to: 'b' } }, framesLayer(d));
    expect(local.span).toBeNull();
    close(multiplyMatrix(layerMatrix(framesLayer(d).t), layerMatrix(local.t)), layerMatrix(text.t));
  });
});

describe('mixing a layer into frames', () => {
  it('keeps it once as a stamp over the animated layer, added to the chosen cells, and takes it off the list', () => {
    const d = withText(animated(3));
    const [a, b, c] = ids(d);
    const text = d.layers[1];
    const n = mixIntoFrames(d, text.id, [c, a]);
    expect(n.layers.map(l => l.id)).toEqual([d.layers[0].id]);
    const [id] = Object.keys(n.stamps);
    expect(n.stamps[id]).toEqual({ element: { ...text, t: { ...text.t, x: 0, y: 0 } }, mode: 'over' });
    const cells = framesLayer(n).cells;
    expect([a, b, c].map(f => cells[f].stamps)).toEqual([[id], [], [id]]);
    expect(cells[b]).toBe(framesLayer(d).cells[b]);
    expect(parseDocument(JSON.parse(JSON.stringify(n))).ok).toBe(true);
  });

  it('slips a layer below the animated one under it; mixes into the one asked', () => {
    const d = withRectBelow(animated(2));
    const n = mixIntoFrames(d, d.layers[0].id, ids(d));
    expect(Object.values(n.stamps)[0].mode).toBe('under');
    expect(n.layers).toHaveLength(1);
    const two = withText(withRectBelow(animated(2)));
    expect(mixIntoFrames(two, two.layers[2].id, ids(two), two.layers[1].id).layers).toHaveLength(2);
  });

  it('changes nothing for an animated layer, a locked target, no frame, or no animated layer', () => {
    const d = withText(animated(2));
    expect(mixIntoFrames(d, d.layers[0].id, ids(d))).toBe(d);
    expect(mixIntoFrames(d, d.layers[1].id, [])).toBe(d);
    expect(mixIntoFrames(d, 'nope', ids(d))).toBe(d);
    const locked = setLocked(d, d.layers[0].id, true);
    expect(mixIntoFrames(locked, d.layers[1].id, ids(d))).toBe(locked);
    expect(mixIntoFrames(d, d.layers[1].id, ids(d), d.layers[1].id)).toBe(d);
  });
});

describe('painting and erasing on the selection', () => {
  it('stamps the brush’s ink over, the eraser’s erasing, on the selected cells (a missing cell made blank)', () => {
    const d0 = animated(2);
    const [a, b] = ids(d0);
    const f = framesLayer(d0);
    const { [b]: _gone, ...cells } = f.cells;
    const d = { ...d0, layers: [{ ...f, cells }] };
    const ink = makeInk(d, { x: 10, y: 10 });
    const p = stampFrames(d, f.id, [a, b], ink, 'over');
    const e = stampFrames(p, f.id, [b], ink, 'erase');
    const [s1, s2] = Object.keys(e.stamps);
    expect(framesLayer(e).cells[a].stamps).toEqual([s1]);
    expect(framesLayer(e).cells[b]).toEqual({ base: { from: 'blank' }, stamps: [s1, s2] });
    expect(e.stamps[s2].mode).toBe('erase');
    expect(e.stamps[s1].element.t).toMatchObject({ x: -390, y: -390 });
    expect(stampFrames(d, 'nope', [a], ink, 'over')).toBe(d);
    expect(stampFrames(setLocked(d, f.id, true), f.id, [a], ink, 'over').stamps).toEqual({});
  });
});

describe('adding stamps to more frames', () => {
  it('finds the stamps a stroke added and restamps them on other frames without copying', () => {
    const doc = animated(5);
    const f = ids(doc);
    const l = framesLayer(doc);
    const next = stampFrames(doc, l.id, [f[0]], makeInk(doc, { x: 10, y: 10 }), 'over');
    const added = addedStamps(doc, next);
    expect(added).toHaveLength(1);
    expect(added[0].layer).toBe(l.id);
    const more = restampFrames(next, l.id, added[0].stamps, [f[0], f[1], f[2]]);
    const cells = framesLayer(more).cells;
    expect([f[0], f[1], f[2]].map(i => cells[i]?.stamps)).toEqual(Array(3).fill(added[0].stamps));
    expect(cells[f[3]]?.stamps).toEqual([]);
    expect(Object.keys(more.stamps)).toEqual(Object.keys(next.stamps));
    expect(restampFrames(more, l.id, added[0].stamps, [f[1]])).toBe(more);
    expect(restampFrames(more, l.id, ['gone'], [f[4]])).toBe(more);
  });
});

describe('flattening a cell', () => {
  it('asks each linked cell once from 32 stamps, then makes the picture its base', () => {
    const d0 = animated(2);
    const [a, b] = ids(d0);
    const f = framesLayer(d0);
    let d = d0;
    for (let i = 0; i < FLATTEN_AT; i++) {
      expect(cellsToFlatten(d)).toEqual([]);
      d = stampFrames(d, f.id, [a], makeInk(d, { x: 0, y: 0 }), 'over');
    }
    const r = duplicateFrames(d, [a], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const [target] = cellsToFlatten(r.doc);
    expect(cellsToFlatten(r.doc)).toHaveLength(1);
    expect(target).toEqual({ layer: f.id, frame: a, cell: framesLayer(r.doc).cells[a] });
    const flat = applyFlatten(r.doc, target, { id: blob('f'), meta });
    const cells = framesLayer(flat).cells;
    expect(cells[a]).toEqual({ base: { from: 'flat', asset: blob('f') }, stamps: [] });
    expect(cells[r.ids[0]]).toBe(cells[a]);
    expect(cells[b]).toBe(framesLayer(r.doc).cells[b]);
    expect(flat.stamps).toEqual({});
    expect(flat.assets[blob('f')]).toEqual(meta);
    expect(parseDocument(flat).ok).toBe(true);
    const later = stampFrames(r.doc, f.id, [a], makeInk(d, { x: 0, y: 0 }), 'over');
    expect(applyFlatten(later, target, { id: blob('f'), meta })).toBe(later);
  });
});

describe('the recipe of a frame', () => {
  it('lists the visible layers from the bottom, the animated one as its cell: base, then stamps in order', () => {
    let d = withRectBelow(animated(3));
    const [a, b] = ids(d);
    const f = framesLayer(d);
    const ink = makeInk(d, { x: 400, y: 400 });
    d = stampFrames(d, f.id, [a], ink, 'over');
    d = stampFrames(d, f.id, [a], { ...ink, hidden: true }, 'over');
    d = stampFrames(d, f.id, [a], ink, 'erase');
    d = withText(d);
    d = { ...d, layers: d.layers.map((l): Layer => (l.kind === 'text' ? { ...l, span: { from: b, to: b } } : l)) };
    const r = frameRecipe(d, a)!;
    expect(r.index).toBe(0);
    expect(r.frame).toBe(d.timeline!.frames[0]);
    expect(r.steps.map(s => s.kind)).toEqual(['layer', 'cell']);
    const cell = r.steps[1];
    if (cell.kind !== 'cell') throw new Error('cell');
    expect(cell.layer).toBe(framesLayer(d));
    expect(cell.base).toEqual({ from: 'blank' });
    expect(cell.stamps.map(s => s.mode)).toEqual(['over', 'erase']);
    expect(cell.stamps[0].element.t).toMatchObject({ x: 0, y: 0 });
    expect(frameRecipe(d, b)!.steps.map(s => (s.kind === 'layer' ? s.layer.kind : 'cell'))).toEqual([
      'shape',
      'cell',
      'text',
    ]);
    expect(frameRecipe(d, 'nope')).toBeNull();
    const f2 = framesLayer(d);
    const { [b]: _gone, ...cells } = f2.cells;
    const noCell = { ...d, layers: d.layers.map(l => (l.id === f2.id ? { ...f2, cells } : l)) };
    expect(frameRecipe(noCell, b)!.steps).toHaveLength(2);
  });
});
