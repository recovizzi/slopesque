// The book's materials (spec § 4.3, T-010…T-018): the pages (matte paper, curled in the vertex shader, recto and verso
// two textures of one material chosen by the facing, T-035), the cover (laminated board: clearcoat, a generated grain,
// the hinge's groove), the endpapers and the edges (matte), the blocks' paper edge (fine lines). Each patches three's
// physical lighting by `onBeforeCompile`, so the light stays the engine's.
import {
  Color,
  DataTexture,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
  type IUniform,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';
import type { RenderPreset } from '@slopesque/book';
import { CURL_FUNCTIONS, CURL_UNIFORMS } from '../curl/curl-glsl.js';
import { seeded } from '../math.js';
import { REVEAL_GLSL, SHARED_GLSL, type SharedUniforms } from './shaders.js';

/** The uniforms of one sheet (T-033) and its pictures. */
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
}

const glowEnd = /* glsl */ `
if (uGlowPass > 0.5) gl_FragColor.rgb = vec3(0.0);
`;

const withShared = (shader: WebGLProgramParametersWithUniforms, shared: SharedUniforms) => {
  Object.assign(shader.uniforms, shared);
  shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SHARED_GLSL}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${SHARED_GLSL}`)
    .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${REVEAL_GLSL}`);
};

/** A standard material that keeps the uniforms its patched shader reads. */
export class MphMaterial<U extends Record<string, IUniform>> extends MeshStandardMaterial {
  constructor(
    readonly mph: U,
    params: ConstructorParameters<typeof MeshStandardMaterial>[0],
  ) {
    super(params);
  }
}

/** A sheet's material: the curl, recto / verso, the shadows of the gutter, of the curl's hollow and of a turning page. */
export function sheetMaterial(
  shared: SharedUniforms,
  preset: RenderPreset,
  size: [number, number],
): MphMaterial<SheetUniforms> {
  const uniforms: SheetUniforms = {
    uG: { value: [size[0], size[1] / 2] },
    uT: { value: [size[0], size[1] / 2] },
    uR: { value: 0 },
    uLiftTurn: { value: [1, 0] },
    uSide: { value: 1 },
    uSize: { value: size },
    uCurl: { value: 0 },
    uBack: { value: null },
    uBackDarken: { value: preset.materials.paper.backDarken },
    uCurlShadow: { value: preset.materials.curlShadow },
    uDim: { value: 0 },
    uReceive: { value: 1 },
  };
  const m = new MphMaterial(uniforms, {
    color: 0xffffff,
    roughness: preset.materials.paper.roughness,
    metalness: 0,
    side: DoubleSide,
  });
  m.customProgramCacheKey = () => 'mph-sheet';
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>\n${CURL_UNIFORMS}\n${CURL_FUNCTIONS}\nvarying vec2 vMphRest;\nvarying vec2 vMphPlane;\nvarying float vMphHollow;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `vec3 mphNormal;\nvec3 mphPos = mphCurl(position.xy, mphNormal);\nvec3 objectNormal = mphNormal;\n#ifdef USE_TANGENT\nvec3 objectTangent = vec3(tangent.xyz);\n#endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = mphPos;\nvMphRest = position.xy;\nvMphPlane = vec2(mphPos.x, mphPos.y - uSize.y * 0.5);\nvMphHollow = uCurl > 0.5 ? clamp(mphPos.z / max(0.001, 2.0 * uR + 0.001), 0.0, 1.0) * (1.0 - abs(mphNormal.z)) : 0.0;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D uBack;\nuniform float uBackDarken;\nuniform float uCurlShadow;\nuniform float uDim;\nuniform float uReceive;\nuniform float uCurl;\nuniform float uSide;\nvarying vec2 vMphRest;\nvarying vec2 vMphPlane;\nvarying float vMphHollow;`,
      )
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
vec4 mphPaper = gl_FrontFacing ? texture2D(map, vMapUv) : texture2D(uBack, vec2(1.0 - vMapUv.x, vMapUv.y));
diffuseColor *= mphPaper;
#endif
if (!gl_FrontFacing) diffuseColor.rgb *= 1.0 - uBackDarken;
diffuseColor.rgb *= mphGutter(vMphRest.x);
// the hollow of the curl: its inner face only (the face up at rest: the recto turning forward, the verso back)
if (gl_FrontFacing == (uSide > 0.0)) diffuseColor.rgb *= 1.0 - uCurlShadow * vMphHollow;
diffuseColor.rgb *= 1.0 - mphTurnShadow(vMphPlane) * uReceive * (1.0 - uCurl);
diffuseColor.rgb *= 1.0 - uDim;`,
      )
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${glowEnd}`);
  };
  return m;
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
): MeshPhysicalMaterial {
  const c = preset.materials.cover;
  const m = new MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: c.roughness,
    metalness: 0,
    clearcoat: c.clearcoat,
    clearcoatRoughness: c.clearcoatRoughness,
    normalMap: grain,
  });
  m.normalScale.setScalar(c.grain);
  const uniforms = { uHinge: { value: hinge } };
  m.userData = { uniforms };
  m.customProgramCacheKey = () => 'mph-cover';
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vMphLocal;\nvarying vec3 vMphAcross;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMphLocal = vec3(position.xy, normal.z);\nvMphAcross = normalize(normalMatrix * vec3(1.0, 0.0, 0.0));',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float uHinge;\nvarying vec3 vMphLocal;\nvarying vec3 vMphAcross;',
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
// the groove: a soft valley along the spine, on the outer face only
float mphG = (vMphLocal.x - uHinge) / 0.16;
if (vMphLocal.z > 0.5 && abs(mphG) < 1.0) {
  float slope = sin(mphG * 3.141592653589793) * 0.55;
  normal = normalize(normal - vMphAcross * slope);
}`,
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
float mphV = (vMphLocal.x - uHinge) / 0.2;
if (vMphLocal.z > 0.5) diffuseColor.rgb *= 1.0 - 0.12 * exp(-mphV * mphV);`,
      )
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${glowEnd}`);
  };
  return m;
}

/** Matte paper: endpapers (they receive the turning page's shadow) and edges; a plain colour when no picture. */
export function paperMaterial(
  shared: SharedUniforms,
  roughness: number,
  receives: boolean,
  color = 0xffffff,
): MphMaterial<{ uDim: IUniform<number> }> {
  const uniforms = { uDim: { value: 0 } };
  const m = new MphMaterial(uniforms, { color: new Color(color), roughness, metalness: 0 });
  m.customProgramCacheKey = () => (receives ? 'mph-paper-receive' : 'mph-paper');
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vMphPlane;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvMphPlane = (modelMatrix * vec4(position, 1.0)).xy;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uDim;\nvarying vec2 vMphPlane;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n${receives ? 'diffuseColor.rgb *= mphGutter(vMphPlane.x) * (1.0 - mphTurnShadow(vMphPlane));' : ''}\ndiffuseColor.rgb *= 1.0 - uDim;`,
      )
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${glowEnd}`);
  };
  return m;
}

/** The blocks' edge: the paper's fine lines, one per sheet (local z, cm). */
export function blockMaterial(shared: SharedUniforms, roughness: number, sheetCm: number): MeshStandardMaterial {
  const m = new MeshStandardMaterial({ color: 0xf6f1e6, roughness, metalness: 0 });
  const uniforms = { uSheet: { value: sheetCm } };
  m.userData = { uniforms };
  m.customProgramCacheKey = () => 'mph-block';
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vMphZ;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvMphZ = (modelMatrix * vec4(position, 1.0)).z;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSheet;\nvarying float vMphZ;')
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\nfloat mphLine = abs(fract(vMphZ / uSheet) - 0.5) * 2.0;\ndiffuseColor.rgb *= 0.9 + 0.1 * smoothstep(0.0, 0.6, mphLine);`,
      )
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${glowEnd}`);
  };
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
