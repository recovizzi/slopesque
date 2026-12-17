// The material of a leaf that curls (spec § 4.3, T-010, T-033, T-035): a sheet's matte paper, or a soft cover's
// surface (« impression »: a light sheen, a clear coat; « papier »: matte, the paper's grain). One shader patch for
// both: the curl in the vertex shader, recto and verso two textures chosen by the facing, the shadows of the gutter,
// of the curl's hollow and of a turning page — those two on a cover's inner face only, never on its outside.
import {
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  ShaderChunk,
  type IUniform,
  type Texture,
} from 'three';
import type { RenderPreset } from '@slopesque/book';
import { CURL_FUNCTIONS, CURL_UNIFORMS } from '../curl/curl-glsl.js';
import { GLOW_END, withShared } from './materials.js';
import type { SharedUniforms } from './shaders.js';

/** The uniforms of one leaf (T-033) and its pictures. */
export interface SheetUniforms {
  [name: string]: IUniform;
  uG: IUniform<[number, number]>;
  uT: IUniform<[number, number]>;
  uR: IUniform<number>;
  uLiftTurn: IUniform<[number, number]>;
  uSide: IUniform<number>;
  uSize: IUniform<[number, number]>;
  uCurl: IUniform<number>;
  uBack: IUniform<Texture | null>;
  uBackDarken: IUniform<number>;
  uCurlShadow: IUniform<number>;
  uDim: IUniform<number>;
  /** 0 for the sheet that casts the turn's shadow (it does not fall on itself). */
  uReceive: IUniform<number>;
  /** A cover's outer face: 1 its recto (the front cover), −1 its verso (the back cover), 0 none (a sheet). */
  uOuter: IUniform<number>;
  /** Its sides' heights over the binding (right, left) and how far from it they are reached (cm). */
  uDive: IUniform<[number, number]>;
  uDiveReach: IUniform<number>;
  /** A glued block's rise near the gutter (cm; 0: flat) and where it settles from the binding (cm). */
  uRise: IUniform<number>;
  uReach: IUniform<number>;
}

/** A sheet's paper (a standard material). */
export class SheetMaterial extends MeshStandardMaterial {
  constructor(
    readonly mph: SheetUniforms,
    params: ConstructorParameters<typeof MeshStandardMaterial>[0],
  ) {
    super(params);
  }
}

/** A soft cover's surface (a physical material: its clear coat). */
export class SoftCoverMaterial extends MeshPhysicalMaterial {
  constructor(
    readonly mph: SheetUniforms,
    params: ConstructorParameters<typeof MeshPhysicalMaterial>[0],
  ) {
    super(params);
  }
}

export type LeafMaterial = SheetMaterial | SoftCoverMaterial;

export type SoftFinishName = 'print' | 'paper';

function uniformsOf(preset: RenderPreset, size: [number, number], outer: number): SheetUniforms {
  return {
    uG: { value: [size[0], size[1] / 2] },
    uT: { value: [size[0], size[1] / 2] },
    uR: { value: 0 },
    uLiftTurn: { value: [1, 0] },
    uSide: { value: 1 },
    uSize: { value: size },
    uCurl: { value: 0 },
    uBack: { value: null },
    uBackDarken: { value: outer ? 0 : preset.materials.paper.backDarken },
    uCurlShadow: { value: preset.materials.curlShadow },
    uDim: { value: 0 },
    uReceive: { value: 1 },
    uOuter: { value: outer },
    uDive: { value: [0, 0] },
    uDiveReach: { value: 1 },
    uRise: { value: 0 },
    uReach: { value: 1 },
  };
}

const FRAGMENT_HEAD = /* glsl */ `
uniform sampler2D uBack;
uniform float uBackDarken;
uniform float uCurlShadow;
uniform float uDim;
uniform float uReceive;
uniform float uCurl;
uniform float uSide;
uniform float uOuter;
varying vec2 vMphRest;
varying vec2 vMphPlane;
varying float vMphHollow;`;

const FRAGMENT_MAP = /* glsl */ `
#ifdef USE_MAP
vec4 mphPaper = gl_FrontFacing ? texture2D(map, vMapUv) : texture2D(uBack, vec2(1.0 - vMapUv.x, vMapUv.y));
diffuseColor *= mphPaper;
#endif
if (!gl_FrontFacing) diffuseColor.rgb *= 1.0 - uBackDarken;
// a cover's outside is the book's: no gutter, no page above it
float mphInner = uOuter == 0.0 || gl_FrontFacing == (uOuter < 0.0) ? 1.0 : 0.0;
diffuseColor.rgb *= mix(1.0, mphGutter(vMphRest.x), mphInner);
// the hollow of the curl: its inner face only (the face up at rest: the recto turning forward, the verso back)
if (gl_FrontFacing == (uSide > 0.0)) diffuseColor.rgb *= 1.0 - uCurlShadow * vMphHollow;
diffuseColor.rgb *= 1.0 - mphTurnShadow(vMphPlane) * uReceive * (1.0 - uCurl) * mphInner;
diffuseColor.rgb *= 1.0 - uDim;`;

/** The leaf's place across the gutter (`leafPoint` of turns/leaf-pose.ts, the same steps): from the binding, each
 *  side reaches its height (`uDive`: the right's, the left's) `uDiveReach` from it; a glued block's pages rise in a
 *  hump, nothing at the binding, `uRise` at `uReach` from it. The normal tilted with the slope. */
const GUTTER = /* glsl */ `
uniform vec2 uDive;
uniform float uDiveReach;
uniform float uRise;
uniform float uReach;
void mphGutterShape(inout vec3 pos, inout vec3 normal) {
  float side = pos.x >= 0.0 ? 1.0 : -1.0;
  float u = min(1.0, abs(pos.x) / max(uDiveReach, 1e-6));
  float dive = pos.x >= 0.0 ? uDive.x : uDive.y;
  pos.z += dive * (1.0 - (1.0 - u) * (1.0 - u));
  float slope = side * dive * 2.0 * (1.0 - u) / max(uDiveReach, 1e-6);
  if (uRise > 0.0) {
    float x = abs(pos.x) / uReach;
    float e = exp(1.0 - x);
    pos.z += uRise * x * e;
    slope += side * uRise / uReach * (1.0 - x) * e;
  }
  normal = normalize(vec3(normal.x - slope * normal.z, normal.y, normal.z));
}`;

/** The normal where a fold is tighter than a cell of the grid (a page landing, its fold at the binding): along that
 *  cell its two sides' normals cancel out, or the far side's shows (facing away: a dark line); there the facet's own
 *  is taken. */
export const FOLD_NORMAL = ShaderChunk.normal_fragment_begin.replace(
  'vec3 normal = normalize( vNormal );',
  `vec3 normal = normalize(vNormal);
vec3 mphFacet = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))) * faceDirection;
float mphTrust = smoothstep(0.2, 0.6, length(vNormal))
  * smoothstep(-0.2, 0.0, dot(normal * faceDirection, normalize(vViewPosition)));
normal = normalize(mix(mphFacet, normal, mphTrust));`,
);

/** The curl and the two faces patched into a lit material (its light stays three's). */
function curled(m: LeafMaterial, shared: SharedUniforms, key: string): void {
  m.customProgramCacheKey = () => key;
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, m.mph);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${CURL_UNIFORMS}\n${CURL_FUNCTIONS}\n${GUTTER}\nvarying vec2 vMphRest;\nvarying vec2 vMphPlane;\nvarying float vMphHollow;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 mphNormal;\nvec3 mphPos = mphCurl(position.xy, mphNormal);\nfloat mphCurlZ = mphPos.z;\nmphGutterShape(mphPos, mphNormal);\nvec3 objectNormal = mphNormal;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = mphPos;\nvMphRest = position.xy;\nvMphPlane = vec2(mphPos.x, mphPos.y - uSize.y * 0.5);\nvMphHollow = uCurl > 0.5 ? clamp(mphCurlZ / max(0.001, 2.0 * uR + 0.001), 0.0, 1.0) * (1.0 - abs(mphNormal.z)) : 0.0;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_HEAD}`)
      .replace('#include <map_fragment>', FRAGMENT_MAP)
      .replace('#include <normal_fragment_begin>', FOLD_NORMAL)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${GLOW_END}`);
  };
}

/** A sheet's material: the pages' matte paper. */
export function sheetMaterial(shared: SharedUniforms, preset: RenderPreset, size: [number, number]): SheetMaterial {
  const m = new SheetMaterial(uniformsOf(preset, size, 0), {
    color: 0xffffff,
    roughness: preset.materials.paper.roughness,
    metalness: 0,
    side: DoubleSide,
  });
  curled(m, shared, 'mph-sheet');
  return m;
}

/** A soft cover's material, in its finish; `outer`: its outside's face (1 the recto, −1 the verso); `grain`: the
 *  paper's bumps (the boards' normal map). */
export function softCoverMaterial(
  shared: SharedUniforms,
  preset: RenderPreset,
  size: [number, number],
  finish: SoftFinishName,
  outer: 1 | -1,
  grain: Texture,
): SoftCoverMaterial {
  const m = new SoftCoverMaterial(uniformsOf(preset, size, outer), {
    color: 0xffffff,
    metalness: 0,
    side: DoubleSide,
    normalMap: grain,
  });
  tuneSoftCover(m, preset, finish);
  curled(m, shared, 'mph-soft-cover');
  return m;
}

/** A soft cover's finish set from the preset (the lab changes it live). */
export function tuneSoftCover(m: SoftCoverMaterial, preset: RenderPreset, finish: SoftFinishName): void {
  const f = preset.softCover[finish];
  m.roughness = f.roughness;
  m.clearcoat = f.clearcoat;
  m.clearcoatRoughness = f.clearcoatRoughness;
  m.normalScale.setScalar(f.grain);
  m.mph.uCurlShadow.value = preset.materials.curlShadow;
}

/** A sheet's paper set from the preset. */
export function tuneSheet(m: SheetMaterial, preset: RenderPreset): void {
  m.roughness = preset.materials.paper.roughness;
  m.mph.uBackDarken.value = preset.materials.paper.backDarken;
  m.mph.uCurlShadow.value = preset.materials.curlShadow;
}
