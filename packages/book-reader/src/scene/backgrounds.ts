// The background behind the book (spec § 4.8, F-130…F-134): Uni (a colour and soft halos on the sides), Étoilé (night
// blue, stars twinkling slowly, none in the oval behind the book, more on the edges), Neige (frost, flakes falling
// behind the book on three depths). Seeded, so a test sees the same sky twice; frozen under « reduce motion »; one
// draw for the quad and one for the particles (T-074).
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Mesh,
  NormalBlending,
  PlaneGeometry,
  Points,
  ShaderMaterial,
} from 'three';
import type { Background, RenderPreset } from '@slopesque/book';
import { lerp, seeded } from '../math.js';
import { BACKDROP_FRAGMENT, BACKDROP_VERTEX, PARTICLES_FRAGMENT, PARTICLES_VERTEX } from './backgrounds-glsl.js';

export interface Backdrop {
  group: Group;
  quad: Mesh<PlaneGeometry, ShaderMaterial>;
  points: Points<BufferGeometry, ShaderMaterial>;
  /** Whether it moves (a frozen one lets the loop stop). */
  animated: boolean;
}

const KIND: Readonly<Record<Background['kind'], number>> = { solid: 0, starry: 1, snow: 2 };

/** The particles of a background: their places (screen) and looks (size, phase, speed, cross or layer). */
export function particles(
  bg: Background,
  preset: RenderPreset['backgrounds'],
  part: number,
  seed: number,
): { at: number[]; look: number[] } {
  const rand = seeded(seed);
  const at: number[] = [];
  const look: number[] = [];
  if (bg.kind === 'solid') return { at, look };
  const [lo, hi] = bg.kind === 'starry' ? preset.stars : preset.flakes;
  const count = Math.round(lerp(lo, hi, bg.density) * part);
  let guard = 0;
  while (at.length / 2 < count && guard++ < count * 40) {
    const x = rand() * 2 - 1;
    const y = rand() * 2.2 - 1.1;
    if (bg.kind === 'starry') {
      // none in the reading oval; denser toward the edges
      const r = Math.hypot(x / 0.72, y / 0.66);
      if (r < 1 || rand() > Math.min(1, 0.25 + (r - 1) * 1.4)) continue;
      const big = rand() < 0.03;
      at.push(x, Math.max(-1, Math.min(1, y)));
      look.push(big ? 2.2 : 1 + rand() * 1.8, rand(), rand(), big ? 1 : 0);
    } else {
      const layer = Math.floor(rand() * 3) / 2;
      at.push(x, y);
      look.push(2 + layer * 3.2 + rand(), rand(), rand(), layer);
    }
  }
  return { at, look };
}

export function backdrop(glow: { value: number }): Backdrop {
  const quad = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      vertexShader: BACKDROP_VERTEX,
      fragmentShader: BACKDROP_FRAGMENT,
      uniforms: {
        uKind: { value: 0 },
        uColor: { value: new Color(1, 1, 1) },
        uTime: { value: 0 },
        uIntensity: { value: 1 },
        uAspect: { value: 1 },
        uHalos: { value: 3 },
        uHaloStrength: { value: 0.08 },
        uGlowPass: glow,
      },
      depthTest: false,
      depthWrite: false,
    }),
  );
  quad.frustumCulled = false;
  quad.renderOrder = -10;
  const points = new Points(
    new BufferGeometry(),
    new ShaderMaterial({
      vertexShader: PARTICLES_VERTEX,
      fragmentShader: PARTICLES_FRAGMENT,
      uniforms: {
        uKind: { value: 1 },
        uTime: { value: 0 },
        uPixels: { value: 1 },
        uIntensity: { value: 1 },
        uAspect: { value: 1 },
        uGlowPass: glow,
      },
      transparent: true,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  points.renderOrder = 5;
  const group = new Group();
  group.add(quad, points);
  return { group, quad, points, animated: false };
}

/** Sets the background: its kind, colour, intensity, density; `part`: the share of particles of the quality. */
export function setBackground(
  b: Backdrop,
  bg: Background,
  preset: RenderPreset['backgrounds'],
  part: number,
  seed: number,
): void {
  const q = b.quad.material.uniforms;
  q.uKind!.value = KIND[bg.kind];
  if (bg.kind === 'solid') (q.uColor!.value as Color).set(bg.color);
  const intensity = bg.intensity === 'subtle' ? 0.6 : 1;
  q.uIntensity!.value = intensity;
  q.uHalos!.value = Math.min(4, preset.halos);
  q.uHaloStrength!.value = preset.haloStrength;
  const p = particles(bg, preset, part, seed);
  b.points.geometry.dispose();
  const g = new BufferGeometry();
  g.setAttribute('aAt', new Float32BufferAttribute(p.at, 2));
  g.setAttribute('aLook', new Float32BufferAttribute(p.look, 4));
  // three draws `position`: the count comes from it
  g.setAttribute('position', new Float32BufferAttribute(new Float32Array((p.at.length / 2) * 3), 3));
  b.points.geometry = g;
  b.points.visible = p.at.length > 0;
  const m = b.points.material;
  m.uniforms.uKind!.value = KIND[bg.kind];
  m.uniforms.uIntensity!.value = intensity;
  m.blending = bg.kind === 'starry' ? AdditiveBlending : NormalBlending;
  m.needsUpdate = true;
  b.animated = true;
}

/** The background at time `ms` (frozen: a fixed time), for a view of this aspect and pixel ratio. */
export function tickBackground(b: Backdrop, ms: number, aspect: number, pixelRatio: number): void {
  const t = ms / 1000;
  b.quad.material.uniforms.uTime!.value = t;
  b.quad.material.uniforms.uAspect!.value = aspect;
  b.points.material.uniforms.uTime!.value = t;
  b.points.material.uniforms.uPixels!.value = pixelRatio;
  b.points.material.uniforms.uAspect!.value = aspect;
}

export function disposeBackdrop(b: Backdrop): void {
  b.quad.geometry.dispose();
  b.quad.material.dispose();
  b.points.geometry.dispose();
  b.points.material.dispose();
}
