// A stapled book's staples as objects (R2B-03): built for a stapled book only, placed and shown by the pose, their
// shape and metal from the preset. Three's objects only (no WebGL: nothing is drawn).
import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { sheetsBySide, type BookDims } from '../book/layout.js';
import { centreSpread } from '../book/staples.js';
import type { EngineBinding } from '../book/source.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, settings, softDims } from '../test-support.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from '../turns/flipper.js';
import { buildBook, disposeBook, tuneBook, type BookMeshes } from './book-mesh.js';
import { poseBook } from './book-pose.js';
import { sharedUniforms } from './shaders.js';

const shared = sharedUniforms();
const STAPLED: EngineBinding = { kind: 'softcover', finish: 'paper' };

const book = (d: BookDims, binding: EngineBinding) => buildBook(d, binding, shared, DEFAULT_PRESET, [8, 2]);

function pose(b: BookMeshes, f: Flipper): void {
  const side = sheetsBySide(b.dims, f.left);
  poseBook(b, shared, {
    flipper: f,
    shown: side,
    target: side,
    curl: DEFAULT_PRESET.curl,
    segments: [8, 2],
    dim: { left: 0, right: 0 },
    stiffness: DEFAULT_PRESET.softCover.stiffness,
    rise: null,
  });
}

const staples = (b: BookMeshes) => {
  if (!b.staples) throw new Error('no staples');
  return b.staples;
};

describe('the staples’ objects', () => {
  it('a stapled book has them, two by default; a hard cover none', () => {
    const s = staples(book(softDims(6), STAPLED));
    expect(s.inside.children).toHaveLength(2);
    expect(s.crowns).toHaveLength(2);
    expect(s.metal.metalness).toBe(1);
    expect(s.metal.roughness).toBe(DEFAULT_PRESET.staples.roughness);
    expect('#' + s.metal.color.getHexString(undefined)).toBe(DEFAULT_PRESET.staples.color);
    expect(book(dims(6), { kind: 'hardcover' }).staples).toBeNull();
  });

  it('the legs show at the centre spread, in the gutter, on its pages; the crowns on the closed book’s fold', () => {
    const d = softDims(6);
    const b = book(d, STAPLED);
    const s = staples(b);
    pose(b, newFlipper(centreSpread(d)));
    expect([s.inside.visible, s.outside.visible]).toEqual([true, false]);
    expect(s.inside.position.z).toBeCloseTo(d.tc + 3 * d.ts);
    expect(s.inside.children.map(g => g.position.y)).toEqual([-d.H / 4, d.H / 4]);
    for (const g of s.inside.children) expect(g.position.x).toBe(0);
    pose(b, newFlipper(2));
    expect([s.inside.visible, s.outside.visible]).toEqual([false, false]);
    pose(b, newFlipper(0));
    expect([s.inside.visible, s.outside.visible]).toEqual([false, true]);
    expect(s.outside.position.z).toBeCloseTo(d.pivot);
    expect(s.crowns[0]?.children[0]?.position.x).toBeLessThan(0);
    pose(b, newFlipper(d.leaves));
    expect(s.crowns[0]?.children[0]?.position.x).toBeGreaterThan(0);
  });

  it('the wire faces outward: its triangles wound to the side its normals point to', () => {
    const s = staples(book(softDims(6), STAPLED));
    const g = s.geometries[1]!;
    const pos = g.getAttribute('position');
    const nor = g.getAttribute('normal');
    const index = g.getIndex()!;
    const v = (i: number) => new Vector3().fromBufferAttribute(pos, index.getX(i));
    for (let t = 0; t < index.count; t += 3) {
      const face = new Vector3().crossVectors(v(t + 1).sub(v(t)), v(t + 2).sub(v(t)));
      expect(face.dot(new Vector3().fromBufferAttribute(nor, index.getX(t)))).toBeGreaterThan(0);
    }
  });

  it('a leaf of the centre spread turning hides the legs (it lies over them)', () => {
    const d = softDims(6);
    const b = book(d, STAPLED);
    const f = stepFlipper(requestTurn(newFlipper(centreSpread(d)), settings(d), 1), settings(d), 200).flipper;
    pose(b, f);
    expect(staples(b).inside.visible).toBe(false);
  });

  it('their count and length from the preset, the metal’s colour live', () => {
    const d = softDims(6);
    const b = book(d, STAPLED);
    const s = staples(b);
    const geometries = s.geometries;
    tuneBook(b, { ...DEFAULT_PRESET, staples: { ...DEFAULT_PRESET.staples, color: '#ff0000' } });
    expect(s.geometries).toBe(geometries);
    expect(s.metal.color.getHexString(undefined)).toBe('ff0000');
    tuneBook(b, { ...DEFAULT_PRESET, staples: { ...DEFAULT_PRESET.staples, count: 3, lengthCm: 2 } });
    expect(s.inside.children).toHaveLength(3);
    expect(s.crowns).toHaveLength(3);
    expect(s.geometries).not.toBe(geometries);
    disposeBook(b);
  });
});
