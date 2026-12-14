// The paper under a render (spec T-153): a drawing without a background, or a transparent one, is drawn on the book's
// white paper (a JPEG has no transparency, and a book's paper is white).
import { PAPER } from '../cover/colour.js';
import type { DrawDocument } from '../draw-seam.js';

const TRANSPARENT = /^#[0-9a-f]{6}00$/i;

/** The drawing on the paper when it has none (what every render draws). */
export function onPaper(doc: DrawDocument): DrawDocument {
  const bg = doc.canvas.background;
  return bg && !TRANSPARENT.test(bg) ? doc : { ...doc, canvas: { ...doc.canvas, background: `${PAPER}ff` } };
}
