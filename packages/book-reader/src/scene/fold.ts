// A stapled book's fold (« non relié »): its cover is one sheet folded round its sheets, so the fold is the
// cover's — a half round as deep as half the book's thickness, from the back cover's binding edge to the front's —,
// in the covers' finish and colours: its front half the front cover's binding edge, its back half the back cover's
// (each picture's column along the fold, as a cover printed in one piece goes on round it). The staples' crowns sit
// on it (`scene/staples.ts`). Under the open book, too narrow to show.
import { MeshPhysicalMaterial, Mesh, type BufferGeometry, type IUniform, type Texture } from 'three';
import type { RenderPreset } from '@slopesque/book';
import type { BookDims } from '../book/layout.js';
import { GLOW_END, tuneFinish, withShared } from './materials.js';
import type { SharedUniforms } from './shaders.js';
import type { SoftFinishName } from './sheet-material.js';
import { bendStrip, stripGeometry } from './strip.js';

/** The fold's surface: `map` the front cover's picture, `uFoldBack` the back cover's. */
export class FoldMaterial extends MeshPhysicalMaterial {
  constructor(
    readonly mph: { uFoldBack: IUniform<Texture | null> },
    params: ConstructorParameters<typeof MeshPhysicalMaterial>[0],
  ) {
    super(params);
  }
}

export type FoldMesh = Mesh<BufferGeometry, FoldMaterial>;

/** Each half of the fold takes its cover's colour at the binding: the front picture's first column (its binding edge),
 *  the back picture's last (the back cover is seen from outside, its binding on the right). */
const FOLD_MAP = /* glsl */ `
#ifdef USE_MAP
vec4 mphCover = vMapUv.x > 0.5 ? texture2D(map, vec2(0.0, vMapUv.y)) : texture2D(uFoldBack, vec2(1.0, vMapUv.y));
diffuseColor *= mphCover;
#endif`;

export function foldMesh(
  shared: SharedUniforms,
  preset: RenderPreset,
  finish: SoftFinishName,
  grain: Texture,
): FoldMesh {
  const mph = { uFoldBack: { value: null } };
  const m = new FoldMaterial(mph, { color: 0xffffff, metalness: 0, normalMap: grain });
  tuneFinish(m, preset.softCover[finish]);
  m.customProgramCacheKey = () => 'mph-fold';
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, mph);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uFoldBack;')
      .replace('#include <map_fragment>', FOLD_MAP)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${GLOW_END}`);
  };
  const mesh = new Mesh(stripGeometry(), m);
  mesh.frustumCulled = false;
  return mesh;
}

/** How deep the fold stands out of the block: half the closed book's thickness (its two covers and its sheets). */
export const foldDepth = (d: BookDims): number => d.spine / 2;

/** The fold from the back cover's binding edge to the front's (their heights, where their leaves lie). */
export const poseFold = (fold: FoldMesh, d: BookDims, back: number, front: number): void =>
  bendStrip(fold, d.boardH, [0, back], [0, front], 'half');
