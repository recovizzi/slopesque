// The post-process (spec § 4.9, D-15, T-081): three.js's own passes, as few as can be. The scene in HDR → a glow pass
// (the scene drawn again where only what shines is lit — the backgrounds' stars and flakes; the book stays black: no
// halo on its cover or its pages — then `UnrealBloomPass`'s blur) → one pass of ours (the bloom added, a light vignette,
// the grain, none by default) → SMAA → `OutputPass` (tone mapping, sRGB). Low quality draws the scene straight to the
// screen (the materials tone-map themselves).
import {
  HalfFloatType,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Scene,
  type Texture,
  type WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { Pass } from 'three/examples/jsm/postprocessing/Pass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { RenderPreset } from '@slopesque/book';
import type { QualitySpec } from '../quality.js';

/** The scene again, only what shines (the shared `uGlowPass`), blurred: `texture` is the bloom alone. */
class GlowPass extends Pass {
  readonly target: WebGLRenderTarget;
  readonly bloom: UnrealBloomPass;

  constructor(
    private readonly scene: Scene,
    private readonly camera: Camera,
    private readonly glow: { value: number },
  ) {
    super();
    this.needsSwap = false;
    this.target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
    this.bloom = new UnrealBloomPass(new Vector2(1, 1), 1, 0.6, 0.85);
  }

  get texture(): Texture {
    return this.bloom.renderTargetsHorizontal[0]!.texture;
  }

  override setSize(w: number, h: number): void {
    this.target.setSize(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2)));
    this.bloom.setSize(w, h);
  }

  override render(renderer: WebGLRenderer): void {
    const before = renderer.getRenderTarget();
    this.glow.value = 1;
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(this.scene, this.camera);
    this.glow.value = 0;
    this.bloom.render(renderer, this.target, this.target, 0, false);
    renderer.setRenderTarget(before);
  }

  override dispose(): void {
    this.target.dispose();
    this.bloom.dispose();
  }
}

const FINISH = {
  uniforms: {
    tDiffuse: { value: null as Texture | null },
    tBloom: { value: null as Texture | null },
    uBloom: { value: 0.35 },
    uVignette: { value: 0.25 },
    uGrain: { value: 0.03 },
    uSeed: { value: 0 },
  },
  vertexShader: /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
uniform sampler2D tDiffuse;
uniform sampler2D tBloom;
uniform float uBloom;
uniform float uVignette;
uniform float uGrain;
uniform float uSeed;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uSeed) * 43758.5453); }
void main() {
  vec4 c = texture2D(tDiffuse, vUv);
  c.rgb += texture2D(tBloom, vUv).rgb * uBloom;
  vec2 q = vUv - 0.5;
  c.rgb *= 1.0 - uVignette * smoothstep(0.25, 0.85, dot(q, q) * 2.2);
  c.rgb *= 1.0 + (hash(vUv * 977.0) - 0.5) * uGrain;
  gl_FragColor = c;
}`,
};

export interface Post {
  composer: EffectComposer;
  glow: GlowPass;
  finish: ShaderPass;
  smaa: SMAAPass;
  /** Extra passes (the lab's ambient occlusion, depth of field), before the finish. */
  extras: Pass[];
}

export function createPost(renderer: WebGLRenderer, scene: Scene, camera: Camera, glow: { value: number }): Post {
  const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const glowPass = new GlowPass(scene, camera, glow);
  composer.addPass(glowPass);
  const finish = new ShaderPass(FINISH);
  finish.uniforms.tBloom!.value = glowPass.texture;
  composer.addPass(finish);
  const smaa = new SMAAPass(1, 1);
  composer.addPass(smaa);
  composer.addPass(new OutputPass());
  return { composer, glow: glowPass, finish, smaa, extras: [] };
}

/** The passes on or off for the quality, and the preset's numbers. `grain`: off in test mode. */
export function tunePost(p: Post, q: QualitySpec, post: RenderPreset['post'], grain: boolean, seed: number): void {
  p.glow.enabled = q.bloom;
  p.glow.bloom.strength = 1;
  p.glow.bloom.radius = post.bloom.radius;
  p.glow.bloom.threshold = post.bloom.threshold;
  p.finish.uniforms.tBloom!.value = p.glow.texture;
  p.finish.uniforms.uBloom!.value = q.bloom ? post.bloom.intensity : 0;
  p.finish.uniforms.uVignette!.value = q.finish ? post.vignette : 0;
  p.finish.uniforms.uGrain!.value = q.finish && grain ? post.grain : 0;
  p.finish.uniforms.uSeed!.value = seed;
  p.smaa.enabled = q.smaa;
}

/** A pass of the lab put in before the finish (or taken out). */
export function setExtraPass(p: Post, pass: Pass, on: boolean): void {
  const has = p.composer.passes.includes(pass);
  if (on && !has) {
    p.composer.insertPass(pass, p.composer.passes.indexOf(p.finish));
    p.extras.push(pass);
  } else if (!on && has) {
    p.composer.removePass(pass);
    p.extras.splice(p.extras.indexOf(pass), 1);
  }
}

export function disposePost(p: Post): void {
  p.glow.dispose();
  p.finish.dispose();
  p.smaa.dispose();
  for (const e of p.extras) e.dispose();
  p.composer.dispose();
}
