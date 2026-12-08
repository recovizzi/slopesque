// What walks the tree (add-draw-motion task 2.5): the layer count, the blobs and the weight, the stamps, the canvas
// resized (every level moves as one), the content's box, the SVG's blockers.
import { describe, expect, it } from 'vitest';
import { contentBounds } from '../geometry/bounds.js';
import { applyMatrix, layerMatrix, multiplyMatrix, type Matrix } from '../geometry/matrix.js';
import { makeFrames } from '../layers.js';
import { growCanvas, setFormat } from '../ops/canvas.js';
import { removeLayers } from '../ops/layers.js';
import { stampFrames } from '../anim/cells.js';
import { animated, framesLayer, ids } from '../anim/test-support.js';
import { FULL_PROFILE } from '../profile.js';
import { svgBlockers } from '../svg/svg.js';
import { blank, blob, withImage } from '../test-support.js';
import type { DrawDocument, Id, Pt } from '../types.js';
import { projectBytes } from '../weight.js';
import { compAt } from './lens.js';
import { comp, evolving, nested, rect } from './test-support.js';
import {
  compDepth,
  compMatrix,
  countLayers,
  pruneAssets,
  referencedBlobs,
  treeFrameIds,
  treeLayers,
  usedStamps,
} from './tree.js';

/** Where the origin of the layer `id`, at the end of `path`, is on the canvas (through every composition). */
function onCanvas(doc: DrawDocument, path: readonly Id[], id: Id, p: Pt = { x: 0, y: 0 }): Pt {
  let m: Matrix = [1, 0, 0, 1, 0, 0];
  for (let i = 1; i <= path.length; i++) m = multiplyMatrix(m, compMatrix(compAt(doc, path.slice(0, i))!, doc.canvas));
  const layers = path.length ? compAt(doc, path)!.layers : doc.layers;
  return applyMatrix(multiplyMatrix(m, layerMatrix(layers.find(l => l.id === id)!.t)), p);
}
const near = (a: Pt, b: Pt) => {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
};

describe('the tree', () => {
  it('counts every layer, a composition included; its depth; its frames', () => {
    const { doc, path } = nested(3, 2);
    expect(countLayers(doc)).toBe(1 + 3 + 3); // the animated layer, three compositions, a rectangle in each
    expect(treeLayers(doc.layers).map(l => l.kind)).toEqual([
      'frames',
      'comp',
      'shape',
      'comp',
      'shape',
      'comp',
      'shape',
    ]);
    expect(compDepth(compAt(doc, path.slice(0, 1))!)).toBe(3);
    expect(compDepth(compAt(doc, path)!)).toBe(1);
    expect(compDepth(doc.layers[0])).toBe(0);
    expect(treeFrameIds(doc)).toHaveLength(2 + 3 * 4);
  });

  it('a neutral composition’s matrix is the identity: nothing moves', () => {
    const d = blank();
    const c = comp(d, [rect(d, 200, 150)]);
    expect(compMatrix(c, d.canvas)).toEqual([1, 0, 0, 1, 0, 0]);
    const turned = { ...c, t: { ...c.t, x: c.t.x + 10, rotation: 90 } };
    const p = applyMatrix(compMatrix(turned, d.canvas), { x: d.canvas.width / 2 + 100, y: d.canvas.height / 2 });
    expect(p.x).toBeCloseTo(d.canvas.width / 2 + 10);
    expect(p.y).toBeCloseTo(d.canvas.height / 2 + 100);
  });

  it('the blobs, the weight and the stamps of the whole tree', () => {
    const img = withImage(blank(), 'a', 1000);
    const doc = { ...img, layers: [comp(img, [img.layers[0]])] };
    expect(referencedBlobs(doc)).toEqual([blob('a')]);
    const bytes = projectBytes(doc);
    expect(bytes).toBeGreaterThan(1000 + JSON.stringify(doc).length - 1);
    expect(projectBytes({ ...doc, layers: [] })).toBeLessThan(bytes - JSON.stringify(doc.layers).length + 10);
    const frames = makeFrames(
      doc,
      { w: 10, h: 10, source: null, cells: { f: { base: { from: 'blank' }, stamps: ['s'] } } },
      { x: 0, y: 0 },
    );
    expect([...usedStamps([comp(doc, [comp(doc, [frames])])])]).toEqual(['s']);
  });

  it('the content’s box holds a composition’s content through its matrix', () => {
    const d = blank();
    const c = comp(d, [rect(d, 200, 150)]);
    expect(contentBounds({ ...d, layers: [c] })).toEqual(contentBounds({ ...d, layers: c.layers }));
    const moved = { ...c, t: { ...c.t, x: c.t.x + 30 } };
    expect(contentBounds({ ...d, layers: [moved] })).toMatchObject({ x: 149 + 30 });
    expect(contentBounds({ ...d, layers: [{ ...c, hidden: true }] })).toBeNull();
  });

  it('a canvas resized moves every level as one: what each shows moves by the content’s shift, once', () => {
    const { doc, path } = nested(3, 2);
    // turn and scale the compositions, and give the deepest rectangle an evolution: all of it must follow
    const turn = (d: DrawDocument, p: readonly Id[], i: number): DrawDocument => {
      const c = compAt(d, p.slice(0, i + 1))!;
      const t = { ...c.t, rotation: 30 * (i + 1), scaleX: 1 + i / 4, x: c.t.x + 7 * i };
      const swap = (layers: DrawDocument['layers']): DrawDocument['layers'] =>
        layers.map(l => (l.id === c.id ? { ...c, t } : l.kind === 'comp' ? { ...l, layers: swap(l.layers) } : l));
      return { ...d, layers: swap(d.layers) };
    };
    let d = turn(turn(turn(doc, path, 0), path, 1), path, 2);
    const deep = compAt(d, path)!;
    const r = deep.layers[0];
    const [a, b] = deep.timeline.frames.map(f => f.id);
    const ev = evolving(r, a, b, { x: r.t.x + 50 });
    const put = (layers: DrawDocument['layers']): DrawDocument['layers'] =>
      layers.map(l => (l.id === r.id ? ev : l.kind === 'comp' ? { ...l, layers: put(l.layers) } : l));
    d = { ...d, layers: put(d.layers) };
    const before = onCanvas(d, path, r.id, { x: 10, y: 5 });
    const resized = setFormat(d, 'free', FULL_PROFILE, { width: 799, height: 640 }); // x: the centre moves by half a pixel
    const dx = Math.round((resized.canvas.width - d.canvas.width) / 2);
    const dy = Math.round((resized.canvas.height - d.canvas.height) / 2);
    near(onCanvas(resized, path, r.id, { x: 10, y: 5 }), { x: before.x + dx, y: before.y + dy });
    const moved = compAt(resized, path)!.layers[0];
    expect(moved.motion!.keys.map(k => k.pose.t.x - moved.t.x)).toEqual([0, 50]); // its steps moved with it
  });

  it('« Libre » grows to a composition’s content, and what it shows stays in place', () => {
    const d = blank();
    const c = comp(d, [rect(d, -40, 100)]);
    const doc = { ...d, layers: [c] };
    const before = onCanvas(doc, [c.id], c.layers[0].id);
    const grown = growCanvas(doc, FULL_PROFILE);
    expect(grown.canvas.width).toBeGreaterThan(d.canvas.width);
    const shift = grown.canvas.width - d.canvas.width;
    near(onCanvas(grown, [c.id], c.layers[0].id), { x: before.x + shift, y: before.y });
    expect(contentBounds(grown)!.x).toBe(0);
  });

  it('a composition does not go to SVG', () => {
    const d = blank();
    expect(svgBlockers({ ...d, layers: [rect(d)] })).toEqual([]);
    expect(svgBlockers({ ...d, layers: [comp(d, [rect(d)])] })).toEqual(['comp']);
  });
});

describe('the assets nothing references', () => {
  it('an image deleted: its asset leaves the document, the others stay; nothing to drop: the same document', () => {
    const two = withImage(withImage(blank(), 'a', 10), 'b', 20);
    expect(pruneAssets(two)).toBe(two);
    const gone = removeLayers(two, [two.layers[0].id]);
    expect(Object.keys(gone.assets)).toHaveLength(2); // the operation keeps the record…
    expect(Object.keys(pruneAssets(gone).assets)).toEqual([blob('b')]); // …the prune drops it
    expect(projectBytes(pruneAssets(gone))).toBeLessThan(projectBytes(gone) - 9);
  });

  it('never an asset still referenced in a composition, at any depth, or by a stamp', () => {
    const img = withImage(blank(), 'a', 10);
    const deep = { ...img, layers: [comp(img, [comp(img, [img.layers[0]])])] };
    expect(pruneAssets(deep)).toBe(deep);
    const anim = withImage(animated(3), 'c', 10);
    const picture = anim.layers.at(-1)!;
    const stamped = stampFrames(
      { ...anim, layers: anim.layers.slice(0, -1) },
      framesLayer(anim).id,
      ids(anim),
      picture,
      'over',
    );
    expect(Object.keys(stamped.stamps)).toHaveLength(1);
    expect(pruneAssets(stamped)).toBe(stamped);
    const withOrphan = { ...stamped, assets: { ...stamped.assets, [blob('z')]: stamped.assets[blob('c')] } };
    expect(Object.keys(pruneAssets(withOrphan).assets)).toEqual([blob('c')]);
  });
});
