// The state of a reading, pure (no three, no DOM): the leaves, the blocks, the closed book turned by hand, the arrival,
// the zoom and pan, the portrait page, the camera's rig; given the gestures (in the book's plane) and the time.
import type { RenderPreset } from '@slopesque/book';
import { sheetsBySide, spreadView, type BookDims } from '../book/layout.js';
import { clampPan, viewSize, zoomAt, zoomed, type Box, type Frame, type ZoomView } from '../camera/framing.js';
import { smoothDamp, type Vec2 } from '../math.js';
import {
  advanceArrival,
  arrivalPose,
  newArrival,
  skipArrival,
  type Arrival,
  type ArrivalPose,
} from '../motion/arrival.js';
import {
  faceCamera,
  newRotation,
  onBackCover,
  rotationIdle,
  stepRotation,
  turnedAway,
  type Rotation,
} from '../motion/rotation.js';
import * as flip from '../turns/flipper.js';
import { edgeGrab } from '../turns/hand.js';
import { flipSettings } from '../turns/settings.js';
import {
  boxFor,
  focusAfter,
  followBox,
  goalFrame,
  newRig,
  rigSettled,
  startPan,
  stepRig,
  type Focus,
  type Rig,
} from './rig.js';

export type ReadingEvent = flip.FlipEvent | { type: 'spread'; position: number } | { type: 'arrived' };

export interface ReadingOptions {
  /** The position to show after the arrival (0: closed on its cover). */
  start: number;
  reduced: boolean;
}

const DIM = 0.45;

export class Reading {
  flipper: flip.Flipper;
  settings: flip.FlipSettings;
  /** The blocks' sheets as shown (they settle after a turn) and their speeds. */
  shown: { left: number; right: number };
  private shownV = { left: 0, right: 0 };
  dim = { left: 0, right: 0 };
  private dimV = { left: 0, right: 0 };
  rotation: Rotation = newRotation();
  arrival: Arrival | null = null;
  arrived = false;
  zoom: ZoomView = { zoom: 1, px: 0, py: 0 };
  focus: Focus = 'right';
  portrait = false;
  rig: Rig = newRig();
  /** The smoothing of the rig's next moves (a zoom is quicker than a new framing). */
  private smoothMs: number;
  /** A turn asked while the closed book faced away: it starts once the book faces the camera. */
  private pendingOpen: 1 | -1 | null = null;
  /** Where the reading goes after the arrival. */
  private start: number;
  private lastShown: number;

  constructor(
    readonly d: BookDims,
    public preset: RenderPreset,
    private readonly opts: ReadingOptions,
  ) {
    this.settings = flipSettings(d, preset.curl, opts.reduced);
    this.flipper = flip.newFlipper(0);
    this.shown = sheetsBySide(d, 0);
    this.start = Math.max(0, Math.min(d.leaves, opts.start));
    this.smoothMs = preset.camera.reframeMs;
    this.lastShown = 0;
  }

  setPreset(p: RenderPreset, reduced = this.opts.reduced): void {
    this.preset = p;
    this.opts.reduced = reduced;
    this.settings = flipSettings(this.d, p.curl, reduced);
  }

  get position(): number {
    return flip.shownPosition(this.flipper);
  }

  get closed(): 'front' | 'back' | null {
    const v = spreadView(this.d, this.flipper.left);
    return this.flipper.turns.some(t => t.motion.kind !== 'peel') ? null : v.closed;
  }

  /** The arrival starts (the textures it needs are there); `null` when there is none (the studio's reopening). */
  beginArrival(): void {
    this.arrival = newArrival(this.opts.reduced);
  }

  skipArrival(): void {
    if (this.arrival && !this.arrived) this.arrival = skipArrival(this.arrival, this.preset.intro);
  }

  arrivalPose(viewHeight: number): ArrivalPose | null {
    return this.arrival && !this.arrived ? arrivalPose(this.arrival, this.preset.intro, viewHeight) : null;
  }

  /** Straight to a position, nothing in motion (the studio's reopening, the tests, an address far in the book). */
  goTo(position: number): void {
    const p = Math.max(0, Math.min(this.d.leaves, position));
    this.flipper = flip.newFlipper(p);
    this.shown = sheetsBySide(this.d, p);
    this.shownV = { left: 0, right: 0 };
    this.rotation = newRotation();
    this.focus = focusAfter(this.d, p, 1);
    this.arrived = true;
    this.arrival = null;
    this.pendingOpen = null;
    this.zoom = { zoom: 1, px: 0, py: 0 };
    this.rig = newRig();
  }

  /** A page asked forward or back (click, key, button): in portrait, the other page of the spread first. */
  turn(dir: 1 | -1): void {
    const c = this.closed;
    if (c) return this.open(c === 'front' ? 1 : -1);
    if (this.portrait && flip.flipperIdle(this.flipper)) {
      const v = spreadView(this.d, this.flipper.left);
      const other = dir === 1 ? this.focus === 'left' && v.right !== null : this.focus === 'right' && v.left !== null;
      if (other) {
        this.focus = dir === 1 ? 'right' : 'left';
        this.rig = startPan(this.rig, this.preset.camera.portraitPanMs);
        return;
      }
    }
    this.flipper = flip.requestTurn(this.flipper, this.settings, dir);
    this.smoothMs = this.preset.camera.zoomMs;
  }

  /** The closed book opened: first back to its face. */
  open(dir: 1 | -1): void {
    if (turnedAway(this.rotation) || !rotationIdle(this.rotation)) {
      this.rotation = faceCamera(this.rotation);
      this.pendingOpen = dir;
      return;
    }
    this.flipper = flip.requestTurn(this.flipper, this.settings, dir);
    this.smoothMs = this.preset.camera.zoomMs;
  }

  /** A hand takes the top leaf of a side at `hand` (leaf frame): by its edge, at the hand's height. */
  dragStart(dir: 1 | -1, hand: Vec2): boolean {
    const before = this.flipper;
    const leaf = dir === 1 ? this.flipper.left : this.flipper.left - 1;
    const G = edgeGrab(hand, this.settings.size(leaf).w);
    this.flipper = flip.startDrag(this.flipper, this.settings, dir, G);
    this.smoothMs = this.preset.camera.zoomMs;
    return this.flipper !== before && !!flip.dragging(this.flipper);
  }

  /** The box the camera frames now, and the whole book's (the pan's limits). */
  box(): Box {
    return followBox(this.d, this.flipper, this.portrait, this.focus);
  }

  bookBox(): Box {
    const p = this.flipper.left;
    return p <= 0 || p >= this.d.leaves ? boxFor(this.d, p, false, 'right') : boxFor(this.d, 1, false, 'right');
  }

  /** The frame at zoom 1 for a view. */
  baseFrame(aspect: number): Frame {
    const c = this.preset.camera;
    const tiltDeg = this.portrait ? c.tiltPortraitDeg : c.tiltLandscapeDeg;
    return goalFrame({ box: this.box(), cz: this.d.spine / 2, aspect, fovDeg: c.fovDeg, tiltDeg, fill: c.fill });
  }

  /** Zoomed by `factor` about a point of the plane (null: the middle of the view); 1 resets. */
  zoomBy(factor: number, at: Vec2 | null, aspect: number): void {
    const base = this.baseFrame(aspect);
    const z = zoomAt(base, this.zoom, factor, this.preset.camera.zoomMax, at);
    this.zoom = clampPan(base, z, this.bookBox(), viewSize(base, this.preset.camera.fovDeg, aspect));
    this.smoothMs = this.preset.camera.zoomMs;
  }

  zoomToggle(at: Vec2 | null, aspect: number): void {
    this.zoomBy(this.zoom.zoom > 1.01 ? 1 / this.zoom.zoom : 2 / this.zoom.zoom, at, aspect);
  }

  /** The view moved by the plane's (dx, dy) (the content follows the hand: the target moves the other way). */
  pan(dx: number, dy: number, aspect: number): void {
    const base = this.baseFrame(aspect);
    const z = { ...this.zoom, px: this.zoom.px - dx, py: this.zoom.py - dy };
    this.zoom = clampPan(base, z, this.bookBox(), viewSize(base, this.preset.camera.fovDeg, aspect));
    this.smoothMs = this.preset.camera.zoomMs;
  }

  /** The view's shape changed (resize, orientation): a new framing, smoothed. */
  reframe(portrait: boolean): void {
    if (portrait !== this.portrait && !portrait) this.focus = 'right';
    this.portrait = portrait;
    this.smoothMs = this.preset.camera.reframeMs;
  }

  /** The frame the camera aims at now. */
  goal(aspect: number): Frame {
    return zoomed(this.baseFrame(aspect), this.zoom);
  }

  /** Time passes: everything moves by `ms`; what happened is returned. */
  step(ms: number, aspect: number): ReadingEvent[] {
    const events: ReadingEvent[] = [];
    if (this.arrival && !this.arrived) {
      this.arrival = advanceArrival(this.arrival, ms);
      if (arrivalPose(this.arrival, this.preset.intro, 1).done) {
        this.arrived = true;
        events.push({ type: 'arrived' });
        if (this.start > 0) this.flipper = flip.requestTurn(this.flipper, this.settings, 1);
      }
    }
    const { flipper, events: flipEvents } = flip.stepFlipper(this.flipper, this.settings, ms);
    this.flipper = flipper;
    for (const e of flipEvents) {
      events.push(e);
      if (e.type === 'land') {
        this.focus = focusAfter(this.d, this.flipper.left, e.dir);
        // an address far in the book: the cover opened, then straight to its spread
        if (e.leaf === 0 && e.dir === 1 && this.start > 1) {
          const target = this.start;
          this.start = 0;
          if (target - 1 <= 3)
            for (let i = 1; i < target; i++) this.flipper = flip.requestTurn(this.flipper, this.settings, 1);
          else this.jumpKeepingView(target);
        } else if (e.leaf === 0 && e.dir === 1) this.start = 0;
      }
    }
    this.rotation = stepRotation(this.rotation, ms, this.preset.rotation, this.opts.reduced, this.d.spined);
    if (!this.pendingOpen && this.closed && onBackCover(this.rotation)) this.turnOver();
    if (this.pendingOpen && rotationIdle(this.rotation) && !turnedAway(this.rotation)) {
      this.flipper = flip.requestTurn(this.flipper, this.settings, this.pendingOpen);
      this.pendingOpen = null;
    }
    this.settle(ms);
    this.rig = stepRig(this.rig, this.goal(aspect), this.smoothMs, ms, this.preset.camera.portraitPullback);
    const shown = this.position;
    if (shown !== this.lastShown) {
      this.lastShown = shown;
      events.push({ type: 'spread', position: shown });
    }
    return events;
  }

  /** Settled on its other cover: now closed on that cover, facing the camera; the camera follows the book. */
  private turnOver(): void {
    const to = this.flipper.left === 0 ? this.d.leaves : 0;
    this.jumpKeepingView(to, (to === 0 ? 1 : -1) * this.d.boardW);
  }

  /** Straight to `target`, the same picture: the camera stays, moved by `shift` along the book. */
  private jumpKeepingView(target: number, shift = 0): void {
    const rig = this.rig;
    this.goTo(target);
    this.rig = rig.frame ? { ...rig, frame: { ...rig.frame, cx: rig.frame.cx + shift } } : rig;
  }

  /** The blocks settle to their new heights; the page not looked at darkens (portrait). */
  private settle(ms: number): void {
    const target = sheetsBySide(this.d, this.flipper.left);
    const t = this.preset.book.blockSettleMs;
    for (const side of ['left', 'right'] as const) {
      const s = smoothDamp(this.shown[side], target[side], this.shownV[side], t / 3, ms);
      this.shown[side] = s.value;
      this.shownV[side] = s.velocity;
      const open = this.flipper.left > 0 && this.flipper.left < this.d.leaves;
      const goal = this.portrait && open && this.focus !== side ? DIM : 0;
      const k = smoothDamp(this.dim[side], goal, this.dimV[side], this.preset.camera.portraitPanMs / 3, ms);
      this.dim[side] = k.value;
      this.dimV[side] = k.velocity;
    }
  }

  /** Something moves (the loop must go on). */
  moving(aspect: number): boolean {
    if (this.arrival && !this.arrived) return true;
    // a held page moves while it catches up with the hand
    if (this.flipper.turns.some(t => t.motion.kind !== 'drag' || !flip.caughtUp(t))) return true;
    if (this.flipper.queue.length > 0) return true;
    if (!rotationIdle(this.rotation) || this.pendingOpen) return true;
    const target = sheetsBySide(this.d, this.flipper.left);
    if (Math.abs(this.shown.left - target.left) > 1e-4 || Math.abs(this.shown.right - target.right) > 1e-4) return true;
    if (this.shownV.left || this.shownV.right || this.dimV.left || this.dimV.right) return true;
    return !rigSettled(this.rig, this.goal(aspect));
  }
}
