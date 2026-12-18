// A stapled book's staples (R2B-03): metal wire (a physical material, fully metallic: the studio's environment gives
// its sheen). Inside, in the gutter of the centre spread, the two legs bent flat toward each other, a soft shadow
// under them on the paper; outside, the crown along the fold of the closed book, on the cover (`scene/fold.ts`), no
// shadow (a flat one would stand off the round fold: a grey halo round the wire). Cheap: two wires and a quad per
// staple inside, a wire outside, the geometries shared. Placed and shown by `poseStaples` (`book/staples.ts`).
import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  PlaneGeometry,
  ShaderMaterial,
  type IUniform,
} from 'three';
import type { RenderPreset, StaplesPreset } from '@slopesque/book';
import type { BookDims } from '../book/layout.js';
import { crownPlace, insideZ, legsCover, stapleHeights } from '../book/staples.js';
import { turnProgress, type Flipper } from '../turns/flipper.js';
import { GLOW_END, withShared } from './materials.js';
import { REVEAL_GLSL, SHARED_GLSL, type SharedUniforms } from './shaders.js';

/** The legs' share of the crown's length (each), the rest a gap between their ends. */
const LEG = 0.42;
/** The shadow's reach beyond the wire, in wire thicknesses. */
const SHADOW_REACH = 3;

export interface StapleMeshes {
  root: Group;
  /** The legs in the gutter (one group per staple, along y). */
  inside: Group;
  /** The crowns on the fold (one group per staple: its crown). */
  outside: Group;
  crowns: Group[];
  metal: MeshPhysicalMaterial;
  /** The metal's reflection of the room, times the scene's. */
  shine: IUniform<number>;
  shadow: ShaderMaterial;
  /** The shadow's strength under the legs in view (the preset's). */
  shade: number;
  geometries: BufferGeometry[];
  /** The values the geometries were made for (a change rebuilds them), the wire's thickness among them. */
  made: string;
  wireCm: number;
}

const shape = (p: StaplesPreset) => JSON.stringify([p.count, p.inset, p.lengthCm, p.wireCm]);

/** The wire's metal (black in the glow pass, faded in with the book). */
function metalMaterial(shared: SharedUniforms, shine: IUniform<number>): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({ metalness: 1 });
  m.customProgramCacheKey = () => 'mph-staple';
  m.onBeforeCompile = shader => {
    withShared(shader, shared);
    shader.uniforms.uShine = shine;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uShine;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= uShine;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${GLOW_END}`);
  };
  return m;
}

/** A soft dark capsule on the paper under a wire: `uCapsule` its half length (straight part) and its radius. */
function shadowMaterial(shared: SharedUniforms): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, uCapsule: { value: [0.5, 0.03] }, uStrength: { value: 0.4 } },
    vertexShader: /* glsl */ `
varying vec2 vLocal;
void main() {
  vLocal = position.xy;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
${SHARED_GLSL}
uniform vec2 uCapsule;
uniform float uStrength;
varying vec2 vLocal;
void main() {
  ${REVEAL_GLSL}
  vec2 q = vec2(abs(vLocal.x), max(abs(vLocal.y) - uCapsule.x, 0.0));
  float sd = length(q) - uCapsule.y;
  float a = uStrength * (1.0 - smoothstep(-uCapsule.y, ${SHADOW_REACH.toFixed(1)} * uCapsule.y, sd));
  gl_FragColor = vec4(0.0, 0.0, 0.0, uGlowPass > 0.5 ? 0.0 : a);
}`,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

/** The wire's sides (a round wire, smoothly shaded). */
const SIDES = 6;

/** A wire along y, `length` long, of the wire's thickness: a smooth prism, its ends open (too small to see). */
function wire(length: number, thickness: number): BufferGeometry {
  const r = thickness / 2;
  const position: number[] = [];
  const normal: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= SIDES; i++) {
    const a = (i / SIDES) * 2 * Math.PI;
    const [nx, nz] = [Math.cos(a), Math.sin(a)];
    for (const y of [-length / 2, length / 2]) {
      position.push(r * nx, y, r * nz);
      normal.push(nx, 0, nz);
    }
    // counter-clockwise seen from outside: the faces toward the camera are drawn
    if (i < SIDES) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setIndex(index);
  return g;
}

/** The staples' meshes for the values of the preset (the old ones disposed). */
function fill(s: StapleMeshes, d: BookDims, p: StaplesPreset): void {
  for (const g of s.geometries) g.dispose();
  s.inside.clear();
  s.outside.clear();
  s.crowns = [];
  const w = p.wireCm;
  const L = p.lengthCm;
  const leg = wire(LEG * L, w);
  const crown = wire(L, w);
  const reach = SHADOW_REACH * w;
  const under = new PlaneGeometry(2 * (w / 2 + reach), L + 2 * reach);
  s.geometries = [leg, crown, under];
  for (const y of stapleHeights(d.H, p)) {
    const legs = new Group();
    legs.position.y = y;
    for (const sign of [-1, 1]) {
      const m = new Mesh(leg, s.metal);
      m.position.set(0, sign * (L / 2 - (LEG * L) / 2), w / 2);
      legs.add(m);
    }
    const shade = new Mesh(under, s.shadow);
    shade.position.z = 0.002;
    legs.add(shade);
    s.inside.add(legs);
    const top = new Group();
    top.position.y = y;
    top.add(new Mesh(crown, s.metal));
    s.outside.add(top);
    s.crowns.push(top);
  }
  s.made = shape(p);
  s.wireCm = w;
}

/** The metal and the shadow set from the preset; the geometries made again when the staples' shape changed. */
export function tuneStaples(s: StapleMeshes, d: BookDims, preset: RenderPreset): void {
  const p = preset.staples;
  s.metal.color = new Color(p.color);
  s.metal.roughness = p.roughness;
  s.shine.value = p.shine;
  s.shadow.uniforms.uCapsule!.value = [Math.max(0, p.lengthCm / 2 - p.wireCm / 2), p.wireCm / 2];
  s.shade = p.shadow;
  if (s.made !== shape(p)) fill(s, d, p);
}

export function buildStaples(d: BookDims, shared: SharedUniforms, preset: RenderPreset): StapleMeshes {
  const inside = new Group();
  const outside = new Group();
  const root = new Group();
  root.add(inside, outside);
  const shine = { value: 1 };
  const s: StapleMeshes = {
    root,
    inside,
    outside,
    metal: metalMaterial(shared, shine),
    shine,
    shadow: shadowMaterial(shared),
    shade: preset.staples.shadow,
    crowns: [],
    geometries: [],
    made: '',
    wireCm: 0,
  };
  tuneStaples(s, d, preset);
  return s;
}

/** The staples placed for the leaves' state: the legs on the centre spread's binding, sunk into the paper as a leaf
 *  comes to lie over them and hidden under it (never at once while in view); the crowns on the fold's apex as it opens
 *  and closes, shown with it. `fold`: the covers' binding edges' heights (the back's, the front's) and whether the fold
 *  is drawn. */
export function poseStaples(
  s: StapleMeshes,
  d: BookDims,
  f: Flipper,
  blocks: { left: number; right: number },
  fold: { back: number; front: number; shown: boolean },
): void {
  const turns = f.turns
    .filter(t => t.motion.kind !== 'peel')
    .map(t => ({ leaf: t.leaf, dir: t.dir, p: Math.min(1, Math.max(0, turnProgress(t))) }));
  const cover = legsCover(d, f.left, turns);
  s.inside.visible = cover < 1;
  s.inside.position.z = insideZ(d, blocks, cover, s.wireCm);
  s.shadow.uniforms.uStrength!.value = s.shade * (1 - cover);
  s.outside.visible = fold.shown;
  const c = crownPlace(fold.back, fold.front, s.wireCm);
  s.outside.position.set(0, 0, c.z);
  for (const top of s.crowns) top.children[0]?.position.set(c.x, 0, 0);
}

export function disposeStaples(s: StapleMeshes): void {
  for (const g of s.geometries) g.dispose();
  s.metal.dispose();
  s.shadow.dispose();
}
