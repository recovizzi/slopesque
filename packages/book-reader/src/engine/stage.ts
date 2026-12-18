// The three.js stage of the engine: the renderer on the host's canvas (WebGL 2), the scene (the background, the
// ground's shadow, the lights, the book's root), the camera, the post-process. It draws one picture when asked: the
// composer in medium and high quality, the scene straight to the screen in low quality.
import {
  ACESFilmicToneMapping,
  AgXToneMapping,
  CineonToneMapping,
  LinearToneMapping,
  NeutralToneMapping,
  NoToneMapping,
  PerspectiveCamera,
  ReinhardToneMapping,
  Scene,
  SRGBColorSpace,
  WebGLRenderer,
  type ToneMapping,
} from 'three';
import type { Background, RenderPreset } from '@slopesque/book';
import { cameraPosition, type Frame } from '../camera/framing.js';
import type { QualitySpec } from '../quality.js';
import { backdrop, disposeBackdrop, setBackground, type Backdrop } from '../scene/backgrounds.js';
import { contactShadow } from '../scene/contact-shadow.js';
import { createLights, disposeLights, prepareEnvironment, tuneLights, type Lights } from '../scene/lights.js';
import { createPost, disposePost, tunePost, type Post } from '../scene/post.js';
import { sharedUniforms, type SharedUniforms } from '../scene/shaders.js';

const TONE: Readonly<Record<RenderPreset['post']['toneMapping'], ToneMapping>> = {
  None: NoToneMapping,
  Linear: LinearToneMapping,
  Reinhard: ReinhardToneMapping,
  Cineon: CineonToneMapping,
  ACESFilmic: ACESFilmicToneMapping,
  AgX: AgXToneMapping,
  Neutral: NeutralToneMapping,
};

export class Stage {
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(28, 1, 1, 5000);
  readonly shared: SharedUniforms = sharedUniforms();
  readonly lights: Lights = createLights();
  readonly backdrop: Backdrop;
  readonly shadow: ReturnType<typeof contactShadow>;
  readonly post: Post;
  /** The canvas's size in CSS pixels and the pixel ratio drawn with. */
  size = { w: 1, h: 1, dpr: 1 };

  /** The background shown (kept to be set again when the quality changes). */
  background: Background;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly test: boolean,
    background: Background,
  ) {
    this.background = background;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: test,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = SRGBColorSpace;
    this.backdrop = backdrop(this.shared.uGlowPass);
    this.shadow = contactShadow(this.shared.uGlowPass);
    this.scene.add(this.backdrop.group, this.shadow, this.lights.group);
    this.post = createPost(this.renderer, this.scene, this.camera, this.shared.uGlowPass);
  }

  /** The preset's light and post-process, for a quality; `grain`: off in test mode. */
  tune(preset: RenderPreset, q: QualitySpec, grain: boolean, seed: number): void {
    tuneLights(this.lights, this.renderer, this.scene, preset.lights);
    this.renderer.toneMapping = TONE[preset.post.toneMapping];
    this.renderer.toneMappingExposure = preset.post.exposure;
    this.camera.fov = preset.camera.fovDeg;
    this.camera.updateProjectionMatrix();
    this.shared.uGutter.value = preset.materials.gutterShadow;
    this.shared.uTurnShadow.value = preset.materials.turnShadow;
    tunePost(this.post, q, preset.post, grain, seed);
  }

  /** A new quality: the light and post-process, the background and the size drawn with, tuned again. */
  applyQuality(preset: RenderPreset, q: QualitySpec, seed: number): void {
    this.tune(preset, q, !this.test, seed);
    this.setBackground(this.background, preset, q, seed);
    this.resize(q);
  }

  setBackground(bg: Background, preset: RenderPreset, q: QualitySpec, seed: number): void {
    this.background = bg;
    setBackground(this.backdrop, bg, preset.backgrounds, q.particles, seed);
  }

  /** The canvas's size read again, drawn at the quality's pixel ratio (1 in test mode). */
  resize(q: QualitySpec): void {
    const c = this.renderer.domElement;
    const dpr = this.test ? 1 : Math.min(globalThis.devicePixelRatio || 1, q.dpr);
    this.size = { w: Math.max(1, c.clientWidth), h: Math.max(1, c.clientHeight), dpr };
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(this.size.w, this.size.h, false);
    this.post.composer.setPixelRatio(dpr);
    this.post.composer.setSize(this.size.w, this.size.h);
    this.camera.aspect = this.size.w / this.size.h;
    this.camera.updateProjectionMatrix();
  }

  get aspect(): number {
    return this.size.w / this.size.h;
  }

  /** The camera placed for a frame (looking at its target, the screen's up toward +y). */
  place(f: Frame): void {
    const [x, y, z] = cameraPosition(f);
    this.camera.position.set(x, y, z);
    this.camera.up.set(0, Math.cos(f.tilt), Math.sin(f.tilt));
    this.camera.lookAt(f.cx, f.cy, f.cz);
    // near and far planes around the book, for the depth's precision
    this.camera.near = Math.max(0.5, f.d * 0.05);
    this.camera.far = f.d * 20 + 500;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  render(q: QualitySpec): void {
    if (q.bloom || q.smaa || q.finish) this.post.composer.render();
    else {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
    }
  }

  /** After a lost context came back: the prefiltered environment again (the rest is sent again lazily). */
  restored(): void {
    const key = this.lights.envKey;
    if (key) prepareEnvironment(this.lights, this.renderer, this.scene, key);
  }

  dispose(): void {
    disposePost(this.post);
    disposeBackdrop(this.backdrop);
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    disposeLights(this.lights);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
