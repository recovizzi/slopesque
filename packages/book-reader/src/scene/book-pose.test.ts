// The book's objects and their pose for a soft cover (« non relié »): its covers are leaves curled like the pages, no
// board, no spine (a stapled one's fold, the cover's); and a hard cover's boards still rigid. Three's objects only (no WebGL: nothing is drawn).
import { DataTexture, type Texture } from 'three';
import { describe, expect, it } from 'vitest';
import type { BookDims } from '../book/layout.js';
import type { EngineBinding } from '../book/source.js';
import { bindTextures, placeholders } from '../engine/bind.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, restPose, settings, stapledDims } from '../test-support.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from '../turns/flipper.js';
import { pageKey, type TextureKey } from '../textures/keys.js';
import { buildBook, curledLeaves, tuneBook, type BookMeshes } from './book-mesh.js';
import { poseBook } from './book-pose.js';
import { sharedUniforms } from './shaders.js';

const PRINT: EngineBinding = { kind: 'stapled', finish: 'print' };
const shared = sharedUniforms();

const book = (d: BookDims, binding: EngineBinding) => buildBook(d, binding, shared, DEFAULT_PRESET, [8, 2]);

function pose(b: BookMeshes, f: Flipper, stiffness = DEFAULT_PRESET.softCover.stiffness): void {
  poseBook(b, shared, restPose(b.dims, f, { stiffness }));
}

/** The flipper `ms` into a turn asked from `left`. */
function turning(d: BookDims, left: number, dir: 1 | -1, ms: number): Flipper {
  return stepFlipper(requestTurn(newFlipper(left), settings(d), dir), settings(d), ms).flipper;
}

const softCovers = (b: BookMeshes) => {
  if (b.covers.kind !== 'soft') throw new Error('not a soft cover');
  return b.covers;
};

describe('a soft cover’s objects', () => {
  it('two leaves on the sheets’ plane, in their finish: no board, no spine, a fold in the same finish', () => {
    const d = stapledDims(4);
    const b = book(d, PRINT);
    const c = softCovers(b);
    expect(c.finish).toBe('print');
    expect(c.front.geometry).toBe(b.sheetGeometry);
    // its two covers and its fold, the blocks, the sheets, its staples
    expect(b.content.children).toHaveLength(2 + 1 + 2 + d.sheets + 1);
    expect([c.spine, c.fold?.material.clearcoat]).toEqual([null, DEFAULT_PRESET.softCover.print.clearcoat]);
    expect(curledLeaves(b).map(([leaf]) => leaf)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(c.front.material.clearcoat).toBe(DEFAULT_PRESET.softCover.print.clearcoat);
    const paper = softCovers(book(d, { kind: 'stapled', finish: 'paper' }));
    expect(paper.front.material.clearcoat).toBe(0);
    expect(paper.front.material.roughness).toBe(DEFAULT_PRESET.softCover.paper.roughness);
    // the front cover's outside is its recto, the back cover's its verso
    expect([c.front.material.mph.uOuter.value, c.back.material.mph.uOuter.value]).toEqual([1, -1]);
  });

  it('a hard cover keeps its boards and its spine; its leaves that curl are the sheets only', () => {
    const d = dims(4);
    const b = book(d, { kind: 'hardcover' });
    expect(b.covers.kind).toBe('boards');
    expect(curledLeaves(b).map(([leaf]) => leaf)).toEqual([1, 2, 3, 4]);
  });

  it('the lab’s finish values set live', () => {
    const b = book(stapledDims(4), PRINT);
    const preset = structuredClone(DEFAULT_PRESET);
    preset.softCover.print = { roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1, grain: 0.2 };
    tuneBook(b, preset);
    const m = softCovers(b).front.material;
    expect([m.roughness, m.clearcoat, m.clearcoatRoughness, m.normalScale.x]).toEqual([0.3, 0.8, 0.1, 0.2]);
  });

  it('closed on its cover: the cover on the block, the back cover on the ground, both flat', () => {
    const d = stapledDims(4);
    const b = book(d, PRINT);
    pose(b, newFlipper(0));
    const { front, back } = softCovers(b);
    expect(front.visible && back.visible).toBe(true);
    expect(front.position.z).toBeGreaterThan(d.tc + d.block);
    expect(front.position.z).toBeLessThan(2 * d.tc + d.block + 0.01);
    expect(back.position.z).toBe(0);
    expect([front.material.mph.uCurl.value, back.material.mph.uCurl.value]).toEqual([0, 0]);
    // open on a middle spread: both covers on the ground, under their blocks
    pose(b, newFlipper(3));
    expect([front.position.z, back.position.z]).toEqual([0, 0]);
    // closed on its back cover: the back cover on the block
    pose(b, newFlipper(d.leaves));
    expect(back.position.z).toBeGreaterThan(d.tc + d.block);
  });

  it('its cover turning curls like a page, rises from the block to the ground, and shades the page below', () => {
    const d = stapledDims(4);
    const b = book(d, PRINT);
    const { front } = softCovers(b);
    pose(b, turning(d, 0, 1, 450));
    expect(front.material.mph.uCurl.value).toBe(1);
    expect(front.material.mph.uR.value).toBeGreaterThan(0);
    expect(front.position.z).toBeGreaterThan(0);
    expect(front.position.z).toBeLessThan(2 * d.tc + d.block + 0.01);
    expect(shared.uTurnOn.value).toBe(1);
    expect(shared.uTurnW.value).toBe(d.W);
  });

  it('stiffer than a page: the same turn curls it with a wider radius, the preset’s stiffness times', () => {
    const d = stapledDims(4);
    const b = book(d, PRINT);
    const { front } = softCovers(b);
    const radius = (stiffness: number) => {
      pose(b, turning(d, 0, 1, 300), stiffness);
      return front.material.mph.uR.value;
    };
    expect(radius(1.6) / radius(1)).toBeCloseTo(1.6, 1);
    // a page keeps its own radius
    pose(b, turning(d, 1, 1, 300), 1.6);
    const page = b.sheets[0]!.material.mph.uR.value;
    expect(page).toBeCloseTo(radius(1), 6);
  });

  it('a hard cover’s board turning stays rigid: no curl, no page’s shadow', () => {
    const d = dims(4);
    const b = book(d, { kind: 'hardcover' });
    pose(b, turning(d, 0, 1, 450));
    expect(shared.uTurnOn.value).toBe(0);
    if (b.covers.kind !== 'boards') throw new Error('not a hard cover');
    expect(b.covers.front.hinge.rotation.y).toBeLessThan(0);
  });

  it('its textures: the front cover shows the cover then its inside, the back cover its inside then the cover', () => {
    const d = stapledDims(4);
    const b = book(d, PRINT);
    const textures = new Map<TextureKey, Texture>();
    const get = (k: TextureKey) => textures.get(k) ?? textures.set(k, new DataTexture()).get(k)!;
    bindTextures(b, get, placeholders());
    const { front, back } = softCovers(b);
    expect(front.material.map).toBe(get(pageKey(0)));
    expect(front.material.mph.uBack.value).toBe(get('endpaper-front'));
    expect(back.material.map).toBe(get('endpaper-back'));
    expect(back.material.mph.uBack.value).toBe(get(pageKey(2 * d.sheets + 1)));
    expect(textures.has('spine')).toBe(false);
  });
});
