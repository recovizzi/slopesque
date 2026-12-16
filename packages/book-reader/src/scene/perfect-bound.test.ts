// A perfect bound book (« dos carré collé », R2B-02) in the engine: soft covers that curl like the stapled book's,
// around a flat glued spine as wide as the printer makes it (`perfectSpineMm`), its spine's texture, its pages rising
// near the gutter (glued, they open less flat), no staples. Three's objects only (no WebGL: nothing is drawn).
import { DataTexture, type Texture } from 'three';
import { describe, expect, it } from 'vitest';
import { perfectSpineMm } from '@slopesque/book/geometry';
import { sheetsBySide, type BookDims } from '../book/layout.js';
import { bindTextures, placeholders } from '../engine/bind.js';
import { DEFAULT_PRESET } from '../preset.js';
import { PERFECT, perfectDims, settings, softDims } from '../test-support.js';
import { dressing, texturesOf, type TextureKey } from '../textures/lod.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from '../turns/flipper.js';
import { buildBook, curledLeaves, type BookMeshes } from './book-mesh.js';
import { poseBook } from './book-pose.js';
import { sharedUniforms } from './shaders.js';

const shared = sharedUniforms();
const RISE = DEFAULT_PRESET.perfectBound;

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
    rise: RISE,
  });
}

const turning = (d: BookDims, left: number, dir: 1 | -1, ms: number): Flipper =>
  stepFlipper(requestTurn(newFlipper(left), settings(d), dir), settings(d), ms).flipper;

const covers = (b: BookMeshes) => {
  if (b.covers.kind !== 'soft' || !b.covers.spine) throw new Error('not a perfect bound book');
  return { ...b.covers, spine: b.covers.spine };
};

/** The spine's points across the book (x, z of its bottom edge). */
const across = (b: BookMeshes) => {
  const pos = covers(b).spine.geometry.getAttribute('position');
  return Array.from({ length: pos.count / 2 }, (_, i) => [pos.getX(2 * i), pos.getZ(2 * i)] as const);
};

describe('a perfect bound book’s dimensions', () => {
  it('soft covers, no board, a spine as wide as the printer’s, its sheets as thick as it says', () => {
    const d = perfectDims(24);
    expect([d.soft, d.stapled, d.spined]).toEqual([true, false, true]);
    expect([d.o, d.rc, d.hinge]).toEqual([0, 0, 0]);
    expect([d.boardW, d.boardH]).toEqual([d.W, d.H]);
    expect(d.spine).toBeCloseTo(perfectSpineMm(48) / 10, 6);
    expect(d.tc).toBe(DEFAULT_PRESET.softCover.thicknessCm);
    expect(d.block).toBeCloseTo(d.spine - 2 * d.tc, 6);
    expect(d.ts * d.sheets).toBeCloseTo(d.block, 6);
    // twice the pages, a wider spine
    expect(perfectDims(48).spine).toBeGreaterThan(d.spine);
    const stapled = softDims(24);
    expect([stapled.stapled, stapled.spined]).toEqual([true, false]);
  });
});

describe('a perfect bound book’s objects', () => {
  it('two soft covers that curl, a flat spine in their finish, no staples', () => {
    const d = perfectDims(6);
    const b = buildBook(d, PERFECT, shared, DEFAULT_PRESET, [8, 2]);
    const c = covers(b);
    expect(curledLeaves(b).map(([leaf]) => leaf)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(c.spine.material.clearcoat).toBe(DEFAULT_PRESET.softCover.print.clearcoat);
    expect(b.staples).toBeNull();
    expect(b.content.children).toContain(c.spine);
  });

  it('its spine wears the spine’s texture; the covers their faces and their insides', () => {
    const d = perfectDims(6);
    const b = buildBook(d, PERFECT, shared, DEFAULT_PRESET, [8, 2]);
    const textures = new Map<TextureKey, Texture>();
    const get = (k: TextureKey) => textures.get(k) ?? textures.set(k, new DataTexture()).get(k)!;
    bindTextures(b, get, placeholders());
    const c = covers(b);
    expect(c.spine.material.map).toBe(get('spine'));
    expect(c.front.material.mph.uBack.value).toBe(get('endpaper-front'));
  });

  it('closed: the spine stands flat along the fold, the book’s whole thickness, just outside the block', () => {
    const d = perfectDims(6);
    const b = buildBook(d, PERFECT, shared, DEFAULT_PRESET, [8, 2]);
    pose(b, newFlipper(0));
    const pts = across(b);
    expect(covers(b).spine.visible).toBe(true);
    expect(pts[0]![1]).toBeCloseTo(0, 6);
    expect(pts.at(-1)![1]).toBeCloseTo(covers(b).front.position.z, 6);
    expect(pts.at(-1)![1]).toBeCloseTo(d.spine, 2);
    // flat: outside the fold (−x), by less than a millimetre
    for (const [x] of pts) expect(x < 0 && x > -0.1).toBe(true);
    // closed on its back cover: the fold faces +x
    pose(b, newFlipper(d.leaves));
    for (const [x] of across(b)) expect(x).toBeGreaterThan(0);
  });

  it('open: the spine under the book, hidden', () => {
    const d = perfectDims(6);
    const b = buildBook(d, PERFECT, shared, DEFAULT_PRESET, [8, 2]);
    pose(b, newFlipper(3));
    expect(covers(b).spine.visible).toBe(false);
  });

  it('open, its pages rise near the gutter; closed, they lie flat; a turning cover opens them gradually', () => {
    const d = perfectDims(6);
    const b = buildBook(d, PERFECT, shared, DEFAULT_PRESET, [8, 2]);
    const rise = (leaf: number) => (leaf === 0 ? covers(b).front : b.sheets[leaf - 1]!).material.mph.uRise.value;
    pose(b, newFlipper(3));
    expect(rise(2)).toBeCloseTo(RISE.riseCm, 9);
    expect(rise(3)).toBeCloseTo(RISE.riseCm, 9);
    expect(b.sheets[0]!.material.mph.uReach.value).toBe(RISE.reachCm);
    pose(b, newFlipper(0));
    expect(rise(1)).toBe(0);
    pose(b, turning(d, 0, 1, 450));
    expect(rise(1)).toBeGreaterThan(0);
    expect(rise(1)).toBeLessThan(RISE.riseCm);
  });

  it('its spine is part of its dressing and of the closed book’s textures', () => {
    const d = perfectDims(6);
    expect(dressing(d)).toContain('spine');
    expect(texturesOf(d, 0)).toContain('spine');
    expect(dressing(softDims(6))).not.toContain('spine');
  });
});
