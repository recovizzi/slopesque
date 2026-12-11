// The part of the board a still shows and its scale (design.md § 8 « Export »): the renderer paints it, the handle's
// `info()` gives its size (the export window, a sticker's or an emoji's size). Texts measured with their fonts.
import { FORMATS, shownBounds, type DrawDocument, type Rect } from '@slopesque/draw';
import { currentMeasure } from './fonts/measure';

/** The part of the board a still shows: the board, or « Libre »'s content on every frame cut to the board, in whole
 *  pixels (the board when nothing is drawn on it); what goes past the board (under its veil) is never shown. */
export function stillBox(doc: DrawDocument): Rect {
  const board = { x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height };
  const c = FORMATS[doc.canvas.format].grows ? shownBounds(doc, currentMeasure()) : null;
  if (!c) return board;
  const x0 = Math.max(0, Math.floor(c.x));
  const y0 = Math.max(0, Math.floor(c.y));
  const x1 = Math.min(board.w, Math.ceil(c.x + c.w));
  const y1 = Math.min(board.h, Math.ceil(c.y + c.h));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : board;
}

/** WebP's quality for the pictures the editor encodes: an animation's frames, a mixed or pixelised layer (the same as
 *  the panel's still pictures). */
export const PICTURE_QUALITY = 0.92;

/** The scale of a still: its longest side at most `maxSide` (never enlarged). */
export const stillScale = (box: Rect, maxSide: number | null) =>
  maxSide === null ? 1 : Math.min(1, maxSide / Math.max(box.w, box.h));
