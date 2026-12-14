// The machine's effects applied to the reading: the screen's pixels turned into the book's plane (the ray through
// the pointer), the leaf's frame for a page held, the hand's speed in cm/s, the pan in cm.
import { Raycaster, type Object3D } from 'three';
import { leafSize, sheetsBySide, type BookDims } from '../book/layout.js';
import { viewSize } from '../camera/framing.js';
import type { Effect, Hit } from '../interaction/interaction-machine.js';
import type { Vec2 } from '../math.js';
import { releaseRotation, rotateBy } from '../motion/rotation.js';
import * as flip from '../turns/flipper.js';
import { bookRay, onPlane, pick, proxies, toLeaf } from './picking.js';
import type { Reading } from './reading.js';
import type { Stage } from './stage.js';

interface Held {
  dir: 1 | -1;
  z: number;
  h: number;
  last: Vec2;
}

export class Gestures {
  private readonly raycaster = new Raycaster();
  private held: Held | null = null;

  constructor(
    private readonly d: BookDims,
    private readonly reading: Reading,
    private readonly stage: Stage,
    private readonly content: Object3D,
  ) {}

  private ray(x: number, y: number) {
    return bookRay(this.raycaster, this.stage.camera, this.content, x, y, this.stage.size);
  }

  /** What is under a point of the canvas. */
  hit(x: number, y: number): Hit {
    const r = this.reading;
    return pick(this.ray(x, y), {
      d: this.d,
      left: r.flipper.left,
      closed: r.closed,
      hoverZone: r.preset.curl.hoverZone,
      half: x < this.stage.size.w / 2 ? 'left' : 'right',
    });
  }

  /** A point of the canvas on the book's top plane (the zoom's center). */
  onBook(x: number, y: number): Vec2 | null {
    if (Number.isNaN(x)) return null;
    return onPlane(this.ray(x, y), this.d.spine / 2);
  }

  apply(e: Effect): void {
    const r = this.reading;
    const aspect = this.stage.aspect;
    switch (e.type) {
      case 'turn':
        return r.turn(e.dir);
      case 'open':
        return r.open(r.closed === 'back' ? -1 : 1);
      case 'dragStart':
        return this.start(e.x, e.y, e.hit);
      case 'dragMove': {
        const h = this.held;
        if (!h) return;
        h.last = { x: e.x, y: e.y };
        const p = onPlane(this.ray(e.x, e.y), h.z);
        if (p) r.flipper = flip.dragTo(r.flipper, toLeaf(p, h.dir, h.h));
        return;
      }
      case 'dragEnd': {
        const h = this.held;
        this.held = null;
        if (!h) return;
        const dt = 0.05;
        const a = onPlane(this.ray(h.last.x, h.last.y), h.z);
        const b = onPlane(this.ray(h.last.x + e.vx * dt, h.last.y + e.vy * dt), h.z);
        const v = a && b ? { x: (h.dir * (b.x - a.x)) / dt, y: (b.y - a.y) / dt } : { x: 0, y: 0 };
        r.flipper = flip.release(r.flipper, r.settings, v);
        return;
      }
      case 'dragCancel':
        this.held = null;
        r.flipper = flip.cancelDrag(r.flipper, r.settings);
        return;
      case 'peel': {
        const dir = e.side === 'right' ? 1 : -1;
        const leaf = dir === 1 ? r.flipper.left : r.flipper.left - 1;
        const { w, h } = leafSize(this.d, leaf);
        r.flipper = flip.peel(r.flipper, r.settings, { dir, corner: { x: w, y: e.corner === 'top' ? h : 0 } });
        return;
      }
      case 'unpeel':
        r.flipper = flip.peel(r.flipper, r.settings, null);
        return;
      case 'rotateBy':
        r.rotation = rotateBy(r.rotation, e.dx, e.dy, r.preset.rotation);
        return;
      case 'rotateEnd':
        r.rotation = releaseRotation(r.rotation, e.vx, e.vy);
        return;
      case 'pan': {
        const f = r.rig.frame;
        if (!f) return;
        const view = viewSize(f, r.preset.camera.fovDeg, aspect);
        return r.pan((e.dx * view.w) / this.stage.size.w, (-e.dy * view.h) / this.stage.size.h, aspect);
      }
      case 'zoomBy':
        return r.zoomBy(e.factor, this.onBook(e.x, e.y), aspect);
      case 'zoomToggle':
        return r.zoomToggle(this.onBook(e.x, e.y), aspect);
      case 'skipArrival':
        return r.skipArrival();
    }
  }

  /** A hand takes a page (or the closed book's cover) where it pressed. */
  private start(x: number, y: number, hit: Hit & { zone: 'page' | 'closed' }): void {
    const r = this.reading;
    const d = this.d;
    let dir: 1 | -1;
    let z: number;
    if (hit.zone === 'page') {
      dir = hit.side === 'right' ? 1 : -1;
      z = proxies(d, r.flipper.left).find(p => p.side === hit.side)?.z ?? d.tc;
    } else {
      dir = r.closed === 'back' ? -1 : 1;
      z = 2 * d.tc + d.block;
    }
    const leaf = dir === 1 ? r.flipper.left : r.flipper.left - 1;
    const { h } = leafSize(d, leaf);
    const p = onPlane(this.ray(x, y), z);
    if (!p) return;
    const G = toLeaf(p, dir, h);
    if (r.dragStart(dir, G)) this.held = { dir, z, h, last: { x, y } };
  }

  /** The sheets on each side: the blocks' goal. */
  target(): { left: number; right: number } {
    return sheetsBySide(this.d, this.reading.flipper.left);
  }
}
