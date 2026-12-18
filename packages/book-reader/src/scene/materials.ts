// The book's materials (spec § 4.3, T-010…T-018): the cover (laminated board: clearcoat, a generated grain, the
// hinge's groove), the endpapers and the edges (matte), the blocks' paper edge (fine lines); the leaves that curl —
// the pages, a soft cover — in `sheet-material.ts`. Each patches three's lit material by `patchMaterial`, so the light
// stays three's; a chunk three renamed throws instead of the patch vanishing.
import {
  Color,
  DataTexture,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type IUniform,
  type Material,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { RenderPreset } from '@slopesque/book';
import { seeded } from '../math.js';
import { REVEAL_GLSL, SHARED_GLSL, type SharedUniforms } from './shaders.js';

/** The book black in the glow pass (only the backgrounds' particles glow). */
const GLOW_END = /* glsl */ `
if (uGlowPass > 0.5) gl_FragColor.rgb = vec3(0.0);
`;

/** The uniforms a patched shader reads, kept on its material (`mph`) for the scene to set. */
export type MphUniforms = Record<string, IUniform>;

/** A standard material that keeps the uniforms its patched shader reads. */
export class MphStandard<U extends MphUniforms> extends MeshStandardMaterial {
  constructor(
    readonly mph: U,
    params: ConstructorParameters<typeof MeshStandardMaterial>[0],
  ) {
    super(params);
  }
}

/** A physical material (a clear coat) that keeps the uniforms its patched shader reads. */
export class MphPhysical<U extends MphUniforms> extends MeshPhysicalMaterial {
  constructor(
    readonly mph: U,
    params: ConstructorParameters<typeof MeshPhysicalMaterial>[0],
  ) {
    super(params);
  }
}

/** Three's shader chunks patched, by name (`common`, `begin_vertex`…): what replaces the chunk's `#include` line. */
export type ChunkPatches = Record<string, string>;

export interface ShaderPatch {
  /** The program's cache key: one per patch. */
  key: string;
  uniforms?: MphUniforms;
  vertex?: ChunkPatches;
  fragment?: ChunkPatches;
}

/** A chunk's `#include` line kept, `code` after it. */
export const after = (chunk: string, code: string): string => `#include <${chunk}>\n${code}`;

/** The first `anchor` of `source` replaced by `code`; an anchor not found throws (three renamed its chunk). */
export function replaceOnce(source: string, anchor: string, code: string): string {
  const at = source.indexOf(anchor);
  if (at < 0) throw new Error(`Shader patch: « ${anchor} » not found in three's source`);
  return source.slice(0, at) + code + source.slice(at + anchor.length);
}

function patchChunks(source: string, chunks: ChunkPatches): string {
  let s = source;
  for (const [chunk, code] of Object.entries(chunks)) s = replaceOnce(s, `#include <${chunk}>`, code);
  return s;
}

/** The shared uniforms and the reveal's fade put into a book's shader. */
function withShared(shader: WebGLProgramParametersWithUniforms, shared: SharedUniforms): void {
  Object.assign(shader.uniforms, shared);
  shader.vertexShader = patchChunks(shader.vertexShader, { common: after('common', SHARED_GLSL) });
  shader.fragmentShader = patchChunks(shader.fragmentShader, {
    common: after('common', SHARED_GLSL),
    clipping_planes_fragment: after('clipping_planes_fragment', REVEAL_GLSL),
  });
}

/** A book's material patched as it compiles: the shared uniforms and the reveal's fade, then its own uniforms and
 *  chunks, and black in the glow pass. */
export function patchMaterial(m: Material, shared: SharedUniforms, p: ShaderPatch): void {
  m.customProgramCacheKey = () => p.key;
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, p.uniforms);
    shader.vertexShader = patchChunks(shader.vertexShader, p.vertex ?? {});
    shader.fragmentShader = patchChunks(shader.fragmentShader, {
      ...p.fragment,
      dithering_fragment: after('dithering_fragment', GLOW_END),
    });
  };
}

/** The procedural grain of the board (a soft normal map, no file): small bumps, seeded. */
export function grainTexture(seed = 7, size = 128): DataTexture {
  const rand = seeded(seed);
  const h = new Float32Array(size * size).map(() => rand());
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)]!;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = at(x + 1, y) - at(x - 1, y);
      const dy = at(x, y + 1) - at(x, y - 1);
      const l = Math.hypot(dx, dy, 2);
      const i = (y * size + x) * 4;
      data[i] = Math.round(((-dx / l) * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round(((-dy / l) * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round(((2 / l) * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  const t = new DataTexture(data, size, size, RGBAFormat);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.repeat.set(10, 10);
  t.needsUpdate = true;
  return t;
}

/** The cover's laminated board: gloss, grain, the hinge's groove along the spine; black in the glow pass, as the whole
 *  book (only the backgrounds' particles glow). `hinge`: the groove's distance from the binding (cm). */
export function coverMaterial(
  shared: SharedUniforms,
  preset: RenderPreset,
  grain: Texture,
  hinge: number,
): MphPhysical<{ uHinge: IUniform<number> }> {
  const m = new MphPhysical({ uHinge: { value: hinge } }, { color: 0xffffff, metalness: 0, normalMap: grain });
  tuneCover(m, preset);
  patchMaterial(m, shared, {
    key: 'mph-cover',
    uniforms: m.mph,
    vertex: {
      common: after('common', 'varying vec3 vMphLocal;\nvarying vec3 vMphAcross;'),
      begin_vertex: after(
        'begin_vertex',
        'vMphLocal = vec3(position.xy, normal.z);\nvMphAcross = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));',
      ),
    },
    fragment: {
      common: after('common', 'uniform float uHinge;\nvarying vec3 vMphLocal;\nvarying vec3 vMphAcross;'),
      normal_fragment_maps: after(
        'normal_fragment_maps',
        `// the groove: a soft valley along the spine, on the outer face only
float mphG = (vMphLocal.x - uHinge) / 0.16;
if (vMphLocal.z > 0.5 && abs(mphG) < 1.0) {
  float slope = sin(mphG * 3.141592653589793) * 0.55;
  normal = normalize(normal - vMphAcross * slope);
}`,
      ),
      map_fragment: after(
        'map_fragment',
        `float mphV = (vMphLocal.x - uHinge) / 0.2;
if (vMphLocal.z > 0.5) diffuseColor.rgb *= 1.0 - 0.12 * exp(-mphV * mphV);`,
      ),
    },
  });
  return m;
}

/** A board's laminate set from the preset (the lab changes it live). */
export const tuneCover = (m: MeshPhysicalMaterial, preset: RenderPreset): void => tuneFinish(m, preset.materials.cover);

/** A cover's surface: a board's laminate, or a soft cover's finish (a perfect bound book's spine). */
export function tuneFinish(m: MeshPhysicalMaterial, c: RenderPreset['materials']['cover']): void {
  m.roughness = c.roughness;
  m.clearcoat = c.clearcoat;
  m.clearcoatRoughness = c.clearcoatRoughness;
  m.normalScale.setScalar(c.grain);
}

/** Matte paper: endpapers (they receive the turning page's shadow) and edges; a plain colour when no picture. */
export function paperMaterial(
  shared: SharedUniforms,
  roughness: number,
  receives: boolean,
  color = 0xffffff,
): MphStandard<{ uDim: IUniform<number> }> {
  const m = new MphStandard({ uDim: { value: 0 } }, { color: new Color(color), roughness, metalness: 0 });
  const shadows = receives ? 'diffuseColor.rgb *= mphGutter(vMphPlane.x) * (1.0 - mphTurnShadow(vMphPlane));' : '';
  patchMaterial(m, shared, {
    key: receives ? 'mph-paper-receive' : 'mph-paper',
    uniforms: m.mph,
    vertex: {
      common: after('common', 'varying vec2 vMphPlane;'),
      begin_vertex: after('begin_vertex', 'vMphPlane = (modelMatrix * vec4(position, 1.0)).xy;'),
    },
    fragment: {
      common: after('common', 'uniform float uDim;\nvarying vec2 vMphPlane;'),
      map_fragment: after('map_fragment', `${shadows}\ndiffuseColor.rgb *= 1.0 - uDim;`),
    },
  });
  return m;
}

/** `blockDip` (turns/block-top.ts) in GLSL: the page's dip `uDrop · (1 − u)²` on its grid's columns, straight between
 *  (checked against it on the GPU: `gutterEquivalence` of the lab). */
export const BLOCK_DIP = /* glsl */ `
uniform float uDrop;
uniform float uHeight;
uniform float uWidth;
uniform float uReach;
uniform float uColumns;
float mphPageDip(float x) {
  float u = min(1.0, x / max(uReach, 1e-6));
  return uDrop * (1.0 - u) * (1.0 - u);
}
float mphBlockDip(float x) {
  float cell = uWidth / max(1.0, uColumns);
  float a = floor(x / cell) * cell;
  return mix(mphPageDip(a), mphPageDip(a + cell), (x - a) / cell);
}`;

/** A block's uniforms: its top's drop at the binding (cm, ≤ 0: the gutter's dip), its height, its width, how far
 *  from the binding its top is reached (cm) and the columns of its top page's grid. */
export interface BlockUniforms {
  [name: string]: IUniform<number>;
  uSheet: IUniform<number>;
  uDrop: IUniform<number>;
  uHeight: IUniform<number>;
  uWidth: IUniform<number>;
  uReach: IUniform<number>;
  uColumns: IUniform<number>;
}

/** The blocks' edge: the paper's fine lines, one per sheet (local z, cm); its top dipping into the gutter as its top
 *  page is drawn — straight between the page's columns (`blockDip` of turns/block-top.ts), never over it. Its box spans
 *  x ∈ [0, 1] from the binding, z ∈ [0, 1]. */
export function blockMaterial(shared: SharedUniforms, roughness: number, sheetCm: number): MphStandard<BlockUniforms> {
  const uniforms: BlockUniforms = {
    uSheet: { value: sheetCm },
    uDrop: { value: 0 },
    uHeight: { value: 1 },
    uWidth: { value: 1 },
    uReach: { value: 1 },
    uColumns: { value: 1 },
  };
  const m = new MphStandard(uniforms, { color: 0xf6f1e6, roughness, metalness: 0 });
  patchMaterial(m, shared, {
    key: 'mph-block',
    uniforms,
    vertex: {
      common: after('common', `${BLOCK_DIP}\nvarying float vMphZ;`),
      begin_vertex: after(
        'begin_vertex',
        `transformed.z *= max(0.0, 1.0 + mphBlockDip(position.x * uWidth) / uHeight);
vMphZ = (modelMatrix * vec4(transformed, 1.0)).z;`,
      ),
    },
    fragment: {
      common: after('common', 'uniform float uSheet;\nvarying float vMphZ;'),
      map_fragment: after(
        'map_fragment',
        `float mphLine = abs(fract(vMphZ / uSheet) - 0.5) * 2.0;\ndiffuseColor.rgb *= 0.9 + 0.1 * smoothstep(0.0, 0.6, mphLine);`,
      ),
    },
  });
  return m;
}

/** A texture of the book from a decoded picture: sRGB, mipmaps, anisotropy (T-091). */
export function pictureSettings(t: Texture, anisotropy: number): Texture {
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = anisotropy;
  t.generateMipmaps = true;
  t.flipY = false;
  t.needsUpdate = true;
  return t;
}
