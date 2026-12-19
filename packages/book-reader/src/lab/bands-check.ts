// The pages along the binding as drawn, read twice on the canvas — with the blocks of pages, then without them.
// The blocks lie under their top pages: hiding them changes no pixel there. A block rising over its page between two
// columns of the page's grid showed as a pale band along the inner side of the page (the low and medium levels).
import { bindingZ } from '../book/layout.js';
import type { BookEngine } from '../engine/engine.js';
import { screenOf } from '../engine/test-api.js';
import { changedPixels, drawWithout, readRect } from './read.js';

export interface BandsCheck {
  /** The pixels read: a strip each side of the binding, twice the gutter's reach wide, most of the pages' height. */
  pixels: number;
  /** The pixels that changed by more than `BAND_STEP` on a channel (0 → 255) without the blocks, and the largest
   *  change. */
  changed: number;
  worst: number;
}

/** A change of a channel past this is a band (the blocks' paper against a page's picture); less, the rounding of the
 *  anti-aliasing. */
export const BAND_STEP = 24;
const KEEP = 0.9;

export function bandsCheck(e: BookEngine): BandsCheck {
  const d = e.dims;
  const reach = 2 * e.reading.preset.book.gutterCm;
  const z = bindingZ(d, e.reading.shown);
  const corners = [-reach, reach].flatMap(x => [-1, 1].map(y => screenOf(e, x, (y * KEEP * d.H) / 2, z)));
  const xs = corners.map(p => p.x);
  const ys = corners.map(p => p.y);
  const s = e.stage.size;
  const x = Math.max(0, Math.min(...xs));
  const y = Math.max(0, Math.min(...ys));
  const rect = { x, y, w: Math.min(s.w, Math.max(...xs)) - x, h: Math.min(s.h, Math.max(...ys)) - y };
  const blocks = [e.meshes.blocks.left, e.meshes.blocks.right];
  e.draw();
  const shown = readRect(e, rect);
  const hidden = drawWithout(
    e,
    () => blocks,
    () => readRect(e, rect),
  );
  e.draw();
  return { pixels: shown.length / 4, ...changedPixels(shown, hidden, BAND_STEP) };
}
