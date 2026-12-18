// A garde as drawn, read twice on the canvas (R5-01) — the picture as it is but for the leaves that turn, then the
// garde alone: wherever no sheet rests on it, nothing but a turning leaf may lie over a garde, as over a page. The
// block of the sheets leaving it drew its top there until it had settled, after the turn: the garde seemed to load.
import type { Object3D } from 'three';
import type { BookEngine } from '../engine/engine.js';
import { screenOf } from '../engine/test-api.js';
import { curledLeaves } from '../scene/book-mesh.js';
import { readRect } from './bands-check.js';

export type GardeSide = 'front' | 'back';

export interface GardeCheck {
  /** The pixels read: most of the garde, away from its edges and from the binding. */
  pixels: number;
  /** The pixels that changed by more than `GARDE_STEP` on a channel (0 → 255) with the garde alone, the largest
   *  change. */
  covered: number;
  worst: number;
}

/** A change of a channel past this is something drawn over the garde; less, the rounding of two same pictures. */
const GARDE_STEP = 6;
const FROM = 0.15;
const TO = 0.85;
const KEEP = 0.8;

/** The object that carries a garde: a board (its endpaper glued inside), or a soft cover's leaf (its inside). */
function carrier(e: BookEngine, side: GardeSide): Object3D {
  const c = e.meshes.covers;
  if (c.kind === 'soft') return side === 'front' ? c.front : c.back;
  return side === 'front' ? c.front.hinge : c.back.hinge;
}

/** A garde read with what lies over it and alone; null when it is not to be seen lying open: its cover closed or
 *  turning, or a sheet resting on it. The canvas is left with the garde alone: the next frame draws it again. */
export function gardeCheck(e: BookEngine, side: GardeSide): GardeCheck | null {
  const d = e.dims;
  const f = e.reading.flipper;
  const cover = side === 'front' ? 0 : d.leaves - 1;
  const onLeft = side === 'front';
  const turning = new Set(f.turns.map(t => t.leaf));
  if (turning.has(cover) || cover < f.left !== onLeft || f.left <= 0 || f.left >= d.leaves) return null;
  const sheets = [...Array(d.sheets).keys()].map(i => i + 1);
  if (sheets.some(l => !turning.has(l) && l < f.left === onLeft)) return null;
  const sign = onLeft ? -1 : 1;
  const z = d.soft ? 0 : d.tc;
  const corners = [FROM, TO].flatMap(u => [-1, 1].map(v => screenOf(e, sign * u * d.W, (v * KEEP * d.H) / 2, z)));
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  const rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: 0 };
  rect.h = Math.max(...ys) - rect.y;
  const leaves = curledLeaves(e.meshes);
  const held = carrier(e, side);
  const read = (alone: boolean) => {
    const before = e.afterPose;
    const was = new Map<Object3D, boolean>();
    const hide = (o: Object3D) => {
      if (!was.has(o)) was.set(o, o.visible);
      o.visible = false;
    };
    e.afterPose = () => {
      before?.();
      for (const [leaf, m] of leaves) if (turning.has(leaf) && m !== held) hide(m);
      if (alone) for (const o of e.meshes.content.children) if (o !== held) hide(o);
    };
    e.draw();
    const px = readRect(e, rect);
    for (const [o, visible] of was) o.visible = visible;
    e.afterPose = before;
    return px;
  };
  const shown = read(false);
  const alone = read(true);
  let covered = 0;
  let worst = 0;
  for (let i = 0; i < shown.length; i += 4) {
    let step = 0;
    for (let c = 0; c < 3; c++) step = Math.max(step, Math.abs(shown[i + c]! - alone[i + c]!));
    worst = Math.max(worst, step);
    if (step > GARDE_STEP) covered++;
  }
  return { pixels: shown.length / 4, covered, worst };
}
