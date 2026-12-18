// An endpaper as drawn, read twice on the canvas — the picture as it is but for the leaves that turn, then the
// endpaper alone: wherever no sheet rests on it, nothing but a turning leaf may lie over an endpaper, as over a page. The
// block of the sheets leaving it drew its top there until it had settled, after the turn: the endpaper seemed to load.
import type { Object3D } from 'three';
import type { BookEngine } from '../engine/engine.js';
import { screenOf } from '../engine/test-api.js';
import { curledLeaves } from '../scene/book-mesh.js';
import { changedPixels, drawWithout, readRect } from './read.js';
import { endpaperOpen, type EndpaperSide } from './endpaper-pose.js';

export interface EndpaperCheck {
  /** The pixels read: most of the endpaper, away from its edges and from the binding. */
  pixels: number;
  /** The pixels that changed by more than `ENDPAPER_STEP` on a channel (0 → 255) with the endpaper alone, the largest
   *  change. */
  covered: number;
  worst: number;
}

/** A change of a channel past this is something drawn over the endpaper; less, the rounding of two same pictures. */
const ENDPAPER_STEP = 6;
const FROM = 0.15;
const TO = 0.85;
const KEEP = 0.8;

/** The object that carries an endpaper: a board (its endpaper glued inside), or a soft cover's leaf (its inside). */
function carrier(e: BookEngine, side: EndpaperSide): Object3D {
  const c = e.meshes.covers;
  if (c.kind === 'soft') return side === 'front' ? c.front : c.back;
  return side === 'front' ? c.front.hinge : c.back.hinge;
}

/** An endpaper read with what lies over it and alone; null when it is not to be seen lying open: its cover closed or
 *  turning, or a sheet resting on it. The canvas is left with the endpaper alone: the next frame draws it again. */
export function endpaperCheck(e: BookEngine, side: EndpaperSide): EndpaperCheck | null {
  const d = e.dims;
  const f = e.reading.flipper;
  if (!endpaperOpen(d, f, side)) return null;
  const onLeft = side === 'front';
  const turning = new Set(f.turns.map(t => t.leaf));
  const sign = onLeft ? -1 : 1;
  const z = d.soft ? 0 : d.tc;
  const corners = [FROM, TO].flatMap(u => [-1, 1].map(v => screenOf(e, sign * u * d.W, (v * KEEP * d.H) / 2, z)));
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  const rect = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: 0 };
  rect.h = Math.max(...ys) - rect.y;
  const leaves = curledLeaves(e.meshes);
  const held = carrier(e, side);
  const read = (alone: boolean) =>
    drawWithout(
      e,
      function* () {
        for (const [leaf, m] of leaves) if (turning.has(leaf) && m !== held) yield m;
        if (alone) for (const o of e.meshes.content.children) if (o !== held) yield o;
      },
      () => readRect(e, rect),
    );
  const shown = read(false);
  const { changed: covered, worst } = changedPixels(shown, read(true), ENDPAPER_STEP);
  return { pixels: shown.length / 4, covered, worst };
}
