// The engine's core: the stage, the book's meshes, the reading, the textures, the interaction machine, and the loop.
// It draws on demand: frames while something moves, `idleFps` for an animated background at rest, none otherwise; in
// test mode, only when the test moves its clock. `BookEngine` (engine.ts) is its surface for the hosts.
import type { Background, RenderPreset } from '@slopesque/book';
import { bookDims, spreadView, type BookDims } from '../book/layout.js';
import type { EngineBook } from '../book/source.js';
import { spreadLabel } from '../i18n.js';
import { newMachine, step, type InputEvent, type Machine } from '../interaction/interaction-machine.js';
import { rotationIdle, turnedAway } from '../motion/rotation.js';
import {
  initialQuality,
  newGovernor,
  QUALITY,
  sampleFrame,
  segmentsFor,
  type Governor,
  type Quality,
} from '../quality.js';
import { setBackground, tickBackground } from '../scene/backgrounds.js';
import { buildBook, regrid, type BookMeshes } from '../scene/book-mesh.js';
import { Pictures } from './pictures.js';
import { Gestures } from './gestures.js';
import { bindInput } from './input.js';
import { Reading, type ReadingEvent } from './reading.js';
import { poseScene } from './scene-pose.js';
import { Stage } from './stage.js';
import type { EngineEvent, EngineOptions } from './types.js';

export abstract class EngineCore {
  readonly book: EngineBook;
  readonly dims: BookDims;
  readonly test: boolean;
  readonly stage: Stage;
  readonly meshes: BookMeshes;
  readonly reading: Reading;
  readonly pictures: Pictures;
  protected readonly gestures: Gestures;
  protected readonly listeners = new Set<(e: EngineEvent) => void>();
  protected readonly cleanups: (() => void)[] = [];
  protected machine: Machine;
  protected governor: Governor;
  protected preset: RenderPreset;
  protected background: Background;
  protected segments: [number, number];
  protected seed: number;
  protected reduced: boolean;
  protected time = 0;
  protected last = -1;
  protected raf = 0;
  protected timer: ReturnType<typeof setTimeout> | null = null;
  protected lastDraw = -Infinity;
  protected loading = -1;
  protected turning = new Set<string>();
  protected paused = false;
  protected disposed = false;
  protected lost = false;
  get store() {
    return this.pictures.store;
  }

  /** The pictures drawn so far (the lab's frame rate). */
  drawn = 0;
  /** Hooks of the lab (its helpers drawn after the pose). */
  afterPose: (() => void) | null = null;

  constructor(protected readonly o: EngineOptions) {
    this.book = o.book;
    this.test = !!o.test;
    this.reduced = !!o.reducedMotion;
    this.seed = o.seed ?? (this.test ? 1 : Math.floor(Math.random() * 1e9));
    this.preset = o.book.preset;
    this.background = o.book.presentation.background;
    this.dims = bookDims(o.book.trimMm, o.book.sheets, o.book.cover, this.preset.book, o.book.binding);
    const level = o.quality ?? initialQuality(this.preset.quality, { panel: !!o.panel, mobile: !!o.mobile });
    this.governor = newGovernor(level);
    this.segments = segmentsFor(level, this.preset.curl.segments);
    this.stage = new Stage(o.canvas, this.test);
    this.meshes = buildBook(this.dims, o.book.binding, this.stage.shared, this.preset, this.segments);
    this.stage.scene.add(this.meshes.root);
    const start = o.start ?? (o.book.presentation.startClosed ? 0 : 1);
    this.reading = new Reading(this.dims, this.preset, { start, reduced: this.reduced });
    const anisotropy = this.stage.renderer.capabilities.getMaxAnisotropy();
    const budget = o.panel || o.mobile ? 128 : 256;
    this.pictures = new Pictures(this.dims, o.book.source, budget, anisotropy, () => this.wake());
    this.pictures.rebind(this.meshes, true);
    this.gestures = new Gestures(this.dims, this.reading, this.stage, this.meshes.content);
    this.machine = newMachine(o.arrival !== false);
    if (o.arrival === false) this.reading.goTo(start);
    this.applyQuality(level, false);
    this.cleanups.push(
      bindInput(o.canvas, o.keys ?? null, {
        hit: (x, y) => this.gestures.hit(x, y),
        now: () => this.time,
        send: e => this.send(e),
      }),
    );
    this.pictures.plan(this.reading.position);
    this.wake();
  }

  on(listener: (e: EngineEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  protected emit(e: EngineEvent): void {
    for (const l of this.listeners) l(e);
  }

  get quality(): Quality {
    return this.governor.level;
  }

  /** The label of the spread shown, in the book's language (« 6–7 / 14 »). */
  label(position = this.reading.position): string {
    return spreadLabel(this.book.lang, spreadView(this.dims, position), 2 * this.dims.sheets);
  }

  // —— input ——

  send(e: InputEvent): void {
    if (this.disposed || this.paused) return;
    const out = step(this.machine, e, this.viewOf());
    this.machine = out.machine;
    for (const effect of out.effects) this.gestures.apply(effect);
    this.noticeTurns();
    this.wake();
  }

  protected noticeTurns(): void {
    const now = new Set<string>();
    for (const t of this.reading.flipper.turns) {
      if (t.motion.kind === 'peel') continue;
      const id = `${t.leaf}:${t.dir}`;
      now.add(id);
      if (!this.turning.has(id)) this.emit({ type: 'turn', leaf: t.leaf, dir: t.dir });
    }
    this.turning = now;
  }

  // —— the loop ——

  /** A frame asked (nothing happens while paused, lost or disposed). */
  wake(): void {
    if (this.raf || this.paused || this.disposed || this.lost) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.raf = requestAnimationFrame(t => this.frame(t));
  }

  protected halt(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.timer) clearTimeout(this.timer);
    this.raf = 0;
    this.timer = null;
  }

  private frame(now: number): void {
    this.raf = 0;
    const dt = this.test || this.last < 0 ? 0 : Math.min(50, now - this.last);
    const continuous = this.last >= 0 && now - this.last < 100;
    this.last = now;
    this.tick(dt);
    this.uploads();
    const moving = this.busy();
    const animated = this.backgroundMoves();
    if (moving || this.pictures.store.pending() || now - this.lastDraw >= 1000 / this.preset.backgrounds.idleFps - 2) {
      this.draw();
      this.lastDraw = now;
      if (!this.test && continuous && moving) this.sample(dt);
    }
    if (this.test) return;
    if (moving || this.pictures.store.pending()) this.wake();
    else if (animated) this.timer = setTimeout(() => this.wake(), 1000 / this.preset.backgrounds.idleFps);
    else this.last = -1;
  }

  /** The time moved by `ms` (the real clock, or the test's). */
  tick(ms: number): void {
    this.time += ms;
    this.maybeArrive();
    const out = step(this.machine, { type: 'tick', t: this.time }, this.viewOf());
    this.machine = out.machine;
    for (const effect of out.effects) this.gestures.apply(effect);
    const events = this.reading.step(ms, this.stage.aspect);
    for (const e of events) this.handle(e);
    this.feedback();
    this.noticeTurns();
    if (this.reading.position !== this.pictures.planned) this.pictures.plan(this.reading.position);
  }

  private viewOf() {
    const r = this.reading;
    return {
      closed: r.closed !== null,
      turnedAway: turnedAway(r.rotation),
      zoomed: r.zoom.zoom > 1.01,
      busy: r.flipper.turns.some(t => t.motion.kind !== 'peel'),
      portrait: r.portrait,
    };
  }

  private handle(e: ReadingEvent): void {
    if (e.type === 'spread') this.emit({ type: 'spread', position: e.position, label: this.label(e.position) });
    else if (e.type === 'arrived') this.emit({ type: 'arrived' });
    else if (e.type === 'half' || e.type === 'land' || e.type === 'back') this.emit(e);
  }

  /** The machine told when what it waits for is over: the arrival, the spring, the return to the face. */
  private feedback(): void {
    const s = this.machine.state.kind;
    const r = this.reading;
    const send = (type: 'arrived' | 'settled' | 'faced') =>
      (this.machine = step(this.machine, { type }, this.viewOf()).machine);
    if (s === 'arrival' && r.arrived) send('arrived');
    if (s === 'release' && !r.flipper.turns.some(t => t.motion.kind === 'drag' || t.motion.kind === 'spring'))
      send('settled');
    if (s === 'returnFace' && rotationIdle(r.rotation)) send('faced');
  }

  /** The arrival starts once its pictures are decoded (the background shows before). */
  private maybeArrive(): void {
    const r = this.reading;
    if (r.arrived || r.arrival) return;
    const ready = this.pictures.arrivalReady();
    if (ready !== this.loading) {
      this.loading = ready;
      this.emit({ type: 'loading', progress: ready });
    }
    if (ready >= 1) r.beginArrival();
  }

  /** The pictures decoded sent to the GPU (one per frame; all at once in test mode), given to the materials. */
  uploads(): void {
    this.pictures.upload(this.stage.renderer, this.test);
    this.pictures.rebind(this.meshes);
  }

  /** Something moves, a click waits for its second, or the rig has not settled. */
  busy(): boolean {
    const s = this.machine.state;
    const waiting = this.o.arrival !== false && !this.reading.arrived;
    return waiting || this.reading.moving(this.stage.aspect) || (s.kind === 'idle' && s.click !== null);
  }

  private backgroundMoves(): boolean {
    return !this.reduced && this.stage.backdrop.animated;
  }

  /** One picture of the scene as it is now. */
  draw(): void {
    if (this.lost || this.disposed) return;
    this.pictures.rebind(this.meshes);
    poseScene(this.meshes, this.stage, this.reading, this.segments);
    this.afterPose?.();
    const s = this.stage.size;
    tickBackground(this.stage.backdrop, this.reduced ? 0 : this.time, s.w / s.h, s.dpr);
    this.stage.render(QUALITY[this.quality]);
    this.drawn++;
  }

  private sample(dt: number): void {
    const g = sampleFrame(this.governor, this.time, dt, this.preset.quality.frameBudgetMs);
    const lower = g.level !== this.governor.level;
    this.governor = g;
    if (lower) this.applyQuality(g.level, true);
  }

  protected applyQuality(level: Quality, announce: boolean): void {
    const q = QUALITY[level];
    const segments = segmentsFor(level, this.preset.curl.segments);
    if (segments.join() !== this.segments.join()) regrid(this.meshes, segments);
    this.segments = segments;
    this.stage.tune(this.preset, q, !this.test, this.seed);
    this.setBackground(this.background);
    this.resize();
    if (announce) this.emit({ type: 'quality', level });
  }

  /** The canvas's size read again (the engine watches it; a host may also call this). */
  resize(): void {
    const c = this.o.canvas;
    const dpr = this.test ? 1 : Math.min(globalThis.devicePixelRatio || 1, QUALITY[this.quality].dpr);
    this.stage.resize(c.clientWidth, c.clientHeight, dpr);
    this.reading.reframe(this.stage.aspect < 1);
    this.wake();
  }

  setBackground(bg: Background): void {
    this.background = bg;
    setBackground(this.stage.backdrop, bg, this.preset.backgrounds, QUALITY[this.quality].particles, this.seed);
    this.wake();
  }
}
