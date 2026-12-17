// The gutter as drawn, read on the canvas just after a picture: along the binding of the open book, each pixel next to
// the line where the two top pages meet, against the background's colour (read in a corner of the canvas). The
// background showing through the gutter would come within a few ΔE2000 of it.
import { bindingZ } from '../book/layout.js';
import type { BookEngine } from '../engine/engine.js';
import { screenOf } from '../engine/test-api.js';
import { deltaE2000, rgbLab, type Rgb } from './colour.js';
import { readAround } from './fidelity.js';

export interface GutterCheck {
  /** The smallest ΔE2000 between a pixel of the gutter and the background. */
  nearest: number;
  background: Rgb;
}

/** The pixels sampled along the binding (a share of the pages' height kept off their heads and tails). */
const ROWS = 40;
const KEEP = 0.9;

export function gutterColumn(e: BookEngine): GutterCheck {
  const d = e.dims;
  const background = readAround(e, 3, 3, 1);
  const bg = rgbLab(background);
  const z = bindingZ(d, e.reading.shown);
  let nearest = Infinity;
  for (let i = 0; i <= ROWS; i++) {
    const at = screenOf(e, 0, (i / ROWS - 0.5) * KEEP * d.H, z);
    for (const dx of [-1, 0, 1]) nearest = Math.min(nearest, deltaE2000(rgbLab(readAround(e, at.x + dx, at.y, 0)), bg));
  }
  return { nearest, background };
}
