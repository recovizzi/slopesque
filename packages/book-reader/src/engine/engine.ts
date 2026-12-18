// The book engine (spec « Un seul moteur pour le lecteur et l'aperçu »): one class its hosts drive — mount it on a
// canvas with a book, move it (next, previous, a spread, the zoom), change its background, preset or quality, pause and
// resume it (the sound fades in 300 ms), dispose of it (its WebGL context freed).
import type { RenderPreset } from '@slopesque/book';
import { newMachine } from '../interaction/interaction-machine.js';
import { newGovernor, pauseGovernor, type Quality } from '../quality.js';
import { disposeBook, tuneBook } from '../scene/book-mesh.js';
import type { TextureKey } from '../textures/keys.js';
import { FADE_MS } from '../audio/book-audio.js';
import type { AudioSnapshot } from '../audio/types.js';
import { EngineCore } from './core.js';
import { watchCanvas } from './lifecycle.js';
import { placeOf, placeSettled } from './place.js';
import { testApi } from './test-api.js';
import type { EngineOptions, TestApi } from './types.js';

export class BookEngine extends EngineCore {
  /** The audio attached (`attachAudio`): its state for the test API. */
  audioProbe: (() => AudioSnapshot) | null = null;
  private heard = '';
  /** The test API this engine put on `window.__MPH_TEST__` (test mode). */
  private readonly api: TestApi | null = null;

  constructor(o: EngineOptions) {
    super(o);
    this.cleanups.push(this.watch(o.canvas));
    if (this.test) window.__MPH_TEST__ = this.api = testApi(this);
  }

  // —— what the hosts ask ——

  get arrived(): boolean {
    return this.reading.arrived;
  }

  /** The page slots heard now (`placeOf`). */
  place(): number[] {
    const r = this.reading;
    return placeOf(this.dims, r.position, r.portrait, r.focus);
  }

  override tick(ms: number): void {
    super.tick(ms);
    const r = this.reading;
    const turning = r.flipper.turns.some(t => t.motion.kind !== 'peel');
    if (placeSettled(r.portrait, turning, r.rig.pan !== null)) {
      const slots = this.place();
      if (slots.join() !== this.heard) {
        this.heard = slots.join();
        this.emit({ type: 'place', slots });
      }
    }
    if (this.test) this.emit({ type: 'time', now: this.time });
  }

  next(): void {
    this.send({ type: 'key', key: 'next' });
  }

  prev(): void {
    this.send({ type: 'key', key: 'prev' });
  }

  zoomIn(): void {
    this.send({ type: 'key', key: 'zoomIn' });
  }

  zoomOut(): void {
    this.send({ type: 'key', key: 'zoomOut' });
  }

  /** Straight to a position (no arrival, nothing moving): the studio's reopening, an address, the tests. */
  goTo(position: number): void {
    this.reading.goTo(position);
    this.machine = newMachine(false);
    this.turning.clear();
    this.wake();
  }

  /** The zoom set at once (no smoothing), about a point of the canvas (CSS pixels) or the middle. */
  zoomTo(zoom: number, at: { x: number; y: number } | null): void {
    const r = this.reading;
    const p = at ? this.gestures.onBook(at.x, at.y) : null;
    r.zoomBy(zoom / r.zoom.zoom, p, this.stage.aspect);
    r.rig = { ...r.rig, frame: r.goal(this.stage.aspect) };
    this.wake();
  }

  /** What is under a point of the canvas (CSS pixels). */
  hit(x: number, y: number) {
    return this.gestures.hit(x, y);
  }

  get backgroundKind() {
    return this.background.kind;
  }

  /** The clock of the engine (ms; the test's in test mode). */
  get clock(): number {
    return this.time;
  }

  /** A new preset (the lab's settings, a book's overrides): what can change in place changes. */
  setPreset(p: RenderPreset): void {
    this.preset = p;
    this.reading.setPreset(p);
    tuneBook(this.meshes, p);
    this.applyQuality(this.quality, false);
  }

  setQuality(level: Quality): void {
    this.governor = newGovernor(level);
    this.applyQuality(level, true);
  }

  setReducedMotion(on: boolean): void {
    this.reduced = on;
    this.reading.setPreset(this.preset, on);
    this.wake();
  }

  /** The rendering paused (the studio's editing, a hidden panel): the sound fades out in 300 ms. */
  pause(): void {
    if (this.paused) return;
    this.paused = true;
    this.halt();
    this.emit({ type: 'pause', fadeMs: FADE_MS });
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false;
    this.last = -1;
    this.governor = pauseGovernor(this.governor);
    this.emit({ type: 'resume', fadeMs: FADE_MS });
    this.wake();
  }

  /** A picture changed at its source (a page edited in the studio). */
  invalidate(key: TextureKey): void {
    this.store.invalidate(key);
    this.wake();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.halt();
    for (const c of this.cleanups) c();
    this.pictures.dispose();
    disposeBook(this.meshes);
    this.stage.dispose();
    this.listeners.clear();
    // another engine's (a test-mode preview beside a test-mode lab) is left in place
    if (this.api && window.__MPH_TEST__ === this.api) delete window.__MPH_TEST__;
  }

  /** The canvas's size and its WebGL context watched. */
  private watch(canvas: HTMLCanvasElement): () => void {
    return watchCanvas(canvas, {
      resize: () => this.resize(),
      lost: () => {
        this.lost = true;
        this.halt();
        this.pictures.store.contextLost();
        this.emit({ type: 'contextlost' });
      },
      restored: () => {
        this.lost = false;
        this.stage.restored();
        this.pictures.rebind(this.meshes, true);
        this.pictures.plan(this.reading.position);
        this.emit({ type: 'contextrestored' });
        this.wake();
      },
      gaveUp: () => this.lost && !this.disposed && this.emit({ type: 'fallback' }),
    });
  }
}
