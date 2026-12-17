// The book's objects at the binding: the leaves' materials given their pose (`leafPoses`, which the frame-by-frame
// checks measure), the higher block dipping with its top page into the gutter, a stapled book's fold — the cover
// wrapped round its sheets, a half round in its colours — with the staples' crowns on it. Three's objects only.
import {
  DataTexture,
  ShaderChunk,
  ShaderLib,
  Vector3,
  type Texture,
  type WebGLProgramParametersWithUniforms,
  type WebGLRenderer,
} from 'three';
import { describe, expect, it } from 'vitest';
import { bindingZ, restZ, sheetsBySide, type BookDims } from '../book/layout.js';
import type { EngineBinding } from '../book/source.js';
import { bindTextures, placeholders } from '../engine/bind.js';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, PERFECT, perfectDims, restPose, settings, softDims } from '../test-support.js';
import { pageKey, type TextureKey } from '../textures/lod.js';
import { newFlipper, requestTurn, stepFlipper, type Flipper } from '../turns/flipper.js';
import { leafPoses } from '../turns/leaf-pose.js';
import { buildBook, curledLeaves, type BookMeshes } from './book-mesh.js';
import { poseBook } from './book-pose.js';
import { foldDepth } from './fold.js';
import { sharedUniforms } from './shaders.js';
import { FOLD_NORMAL } from './sheet-material.js';

const shared = sharedUniforms();
const STAPLED: EngineBinding = { kind: 'softcover', finish: 'paper' };
const book = (d: BookDims, binding: EngineBinding) => buildBook(d, binding, shared, DEFAULT_PRESET, [8, 2]);
const pose = (b: BookMeshes, f: Flipper) => poseBook(b, shared, restPose(b.dims, f));

const fold = (b: BookMeshes) => {
  if (b.covers.kind !== 'soft' || !b.covers.fold) throw new Error('no fold');
  return b.covers.fold;
};

describe('the leaves at the binding', () => {
  it('each leaf’s material takes its pose: its height, its sides’ heights and their reach', () => {
    const d = dims(6);
    const b = book(d, { kind: 'hardcover' });
    for (const f of [
      newFlipper(2),
      stepFlipper(requestTurn(newFlipper(3), settings(d), 1), settings(d), 300).flipper,
    ]) {
      pose(b, f);
      const poses = new Map(leafPoses(d, restPose(d, f)).map(l => [l.leaf, l]));
      for (const [leaf, m] of curledLeaves(b)) {
        const l = poses.get(leaf)!;
        const u = m.material.mph;
        expect([m.visible, m.position.z, u.uDive.value, u.uDiveReach.value]).toEqual([
          l.visible,
          l.z,
          l.dive,
          l.reachCm,
        ]);
        expect(u.uCurl.value).toBe(l.curl ? 1 : 0);
      }
    }
  });

  it('the higher block dips into the gutter with its top page; the other, and a closed book’s, not', () => {
    const d = dims(6);
    const b = book(d, { kind: 'hardcover' });
    pose(b, newFlipper(2));
    const side = sheetsBySide(d, 2);
    const { left, right } = b.blocks;
    expect(left.material.mph.uDrop.value).toBeCloseTo(0, 9);
    expect(right.material.mph.uDrop.value).toBeCloseTo(bindingZ(d, side) - restZ(d, side.right), 9);
    expect(right.material.mph.uReach.value).toBe(DEFAULT_PRESET.book.gutterCm);
    pose(b, newFlipper(0));
    expect(right.material.mph.uDrop.value).toBeCloseTo(0, 9);
  });
  it('a fold tighter than a cell of the grid shades by its facets (three’s chunk patched, not left as it was)', () => {
    expect(ShaderChunk.normal_fragment_begin).toContain('vec3 normal = normalize( vNormal );');
    expect(FOLD_NORMAL).toContain('mphFacet');
    expect(FOLD_NORMAL).not.toContain('vec3 normal = normalize( vNormal );');
  });

  it('every leaf that curls takes it, in every binding (a landing fold drew a dark slit at the gutter in each)', () => {
    const books: [BookDims, EngineBinding][] = [
      [dims(6), { kind: 'hardcover' }],
      [softDims(6), STAPLED],
      [perfectDims(24), PERFECT],
    ];
    for (const [d, binding] of books)
      for (const [leaf, m] of curledLeaves(book(d, binding))) {
        const lib = m.material.type === 'MeshPhysicalMaterial' ? ShaderLib.physical : ShaderLib.standard;
        const shader = {
          uniforms: {},
          vertexShader: lib.vertexShader,
          fragmentShader: lib.fragmentShader,
        } as WebGLProgramParametersWithUniforms;
        m.material.onBeforeCompile(shader, {} as WebGLRenderer);
        expect(shader.fragmentShader, `${binding.kind} leaf ${leaf}`).toContain('mphFacet');
      }
  });
});

describe('a stapled book’s fold', () => {
  it('only a stapled book has one: a perfect bound book its flat spine, a hard cover its boards', () => {
    expect(fold(book(softDims(6), STAPLED))).toBeTruthy();
    const glued = book(perfectDims(24), PERFECT);
    expect(glued.covers.kind === 'soft' && [glued.covers.fold, !!glued.covers.spine]).toEqual([null, true]);
  });

  it('closed: a half round from the back cover’s binding edge to the front’s, its normals outward', () => {
    const d = softDims(6);
    const b = book(d, STAPLED);
    pose(b, newFlipper(0));
    const m = fold(b);
    if (b.covers.kind !== 'soft') throw new Error('not soft');
    const [back, front] = [b.covers.back.position.z, b.covers.front.position.z];
    const centre = new Vector3(0, 0, (back + front) / 2);
    const radius = (front - back) / 2;
    expect(m.visible).toBe(true);
    expect(radius).toBeCloseTo(foldDepth(d), 1);
    const pos = m.geometry.getAttribute('position');
    const nor = m.geometry.getAttribute('normal');
    for (let i = 0; i < pos.count; i++) {
      const p = new Vector3().fromBufferAttribute(pos, i);
      const out = new Vector3(p.x, 0, p.z).sub(centre);
      expect(out.length()).toBeCloseTo(radius, 5);
      expect(p.x).toBeLessThanOrEqual(1e-9);
      expect(new Vector3().fromBufferAttribute(nor, i).dot(out.normalize())).toBeCloseTo(1, 5);
    }
    // open, it lies flat under the book: hidden
    pose(b, newFlipper(3));
    expect(m.visible).toBe(false);
  });

  it('the staples’ crowns sit on it, no shadow round them', () => {
    const d = softDims(6);
    const b = book(d, STAPLED);
    pose(b, newFlipper(0));
    const s = b.staples!;
    for (const top of s.crowns) {
      expect(top.children).toHaveLength(1);
      expect(top.children[0]!.position.x).toBeCloseTo(-(foldDepth(d) + s.wireCm / 2), 9);
    }
  });

  it('in the covers’ colours: the front cover’s picture and the back cover’s', () => {
    const d = softDims(4);
    const b = book(d, STAPLED);
    const textures = new Map<TextureKey, Texture>();
    const get = (k: TextureKey) => textures.get(k) ?? textures.set(k, new DataTexture()).get(k)!;
    bindTextures(b, get, placeholders());
    const m = fold(b).material;
    expect(m.map).toBe(get(pageKey(0)));
    expect(m.mph.uFoldBack.value).toBe(get(pageKey(2 * d.sheets + 1)));
    expect(m.clearcoat).toBe(0);
  });
});
