// The gutter as drawn, read on the canvas just after a picture: along the binding of the open book, each pixel next to
// the line where the two top pages meet, against the background's colour (read in a corner of the canvas) — the
// background showing through the gutter would come within a few ΔE2000 of it —, and against the pages a few pixels
// beside it: a slit (a dark line along the binding, narrower than the gutter's soft shadow) shows as a sharp drop in
// lightness, row after row.
import { bindingZ } from '../book/layout.js';
import type { BookEngine } from '../engine/engine.js';
import { screenOf } from '../engine/test-api.js';
import { deltaE2000, rgbLab, type Rgb } from './colour.js';
import { readAround } from './fidelity.js';

export interface GutterCheck {
  /** The smallest ΔE2000 between a pixel of the gutter and the background. */
  nearest: number;
  /** How much darker the gutter's darkest pixel is than the pages `SIDE` pixels away (CIELAB L*), the median row's. */
  slit: number;
  background: Rgb;
}

/** The pixels sampled along the binding (a share of the pages' height kept off their heads and tails). */
const ROWS = 40;
const KEEP = 0.9;
/** How far round the binding's projection the gutter is searched (a pixel's rounding), and where its pages are read
 *  beside it (CSS pixels). */
const NEAR = 3;
const SIDE = 8;

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? 0;

export function gutterColumn(e: BookEngine): GutterCheck {
  const d = e.dims;
  const background = readAround(e, 3, 3, 1);
  const bg = rgbLab(background);
  const z = bindingZ(d, e.reading.shown);
  const lab = (x: number, y: number) => rgbLab(readAround(e, x, y, 0));
  let nearest = Infinity;
  const dips: number[] = [];
  for (let i = 0; i <= ROWS; i++) {
    const at = screenOf(e, 0, (i / ROWS - 0.5) * KEEP * d.H, z);
    let darkest = Infinity;
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      const c = lab(at.x + dx, at.y);
      if (Math.abs(dx) <= 1) nearest = Math.min(nearest, deltaE2000(c, bg));
      darkest = Math.min(darkest, c.L);
    }
    dips.push((lab(at.x - SIDE, at.y).L + lab(at.x + SIDE, at.y).L) / 2 - darkest);
  }
  return { nearest, slit: median(dips), background };
}
