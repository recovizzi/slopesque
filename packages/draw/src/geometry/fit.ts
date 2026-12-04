// Fitting pictures and growing « Libre ». An image arriving in a canvas is centred and as large as possible without
// distortion, with the angle it was viewed at (the viewer's: a multiple of 90, or free); « Libre » takes the
// picture's own size (its turned box), 2048 at most of side, its ratio kept; then it grows when the content goes past
// an edge, up to the profile's side, never shrinking.
import { fitSide, type Size } from '../formats.js';
import type { Rect } from '../types.js';
import { rad } from './matrix.js';

/** The box of a w × h rectangle turned by `rotation` degrees (exact at multiples of 90). */
export function rotatedSize(size: Size, rotation: number): Size {
  const quarter = Math.round(rotation / 90);
  if (Math.abs(rotation - quarter * 90) < 1e-9)
    return quarter % 2 ? { width: size.height, height: size.width } : { width: size.width, height: size.height };
  const c = Math.abs(Math.cos(rad(rotation)));
  const s = Math.abs(Math.sin(rad(rotation)));
  return { width: size.width * c + size.height * s, height: size.width * s + size.height * c };
}

/** Where an image goes in a canvas: centred, turned by `rotation`, scaled (up or down) to the largest size whose
 *  turned box fits, ratio kept — the transform's x, y, rotation and scale. */
export function containImage(image: Size, canvas: Size, rotation: number) {
  const turned = rotatedSize(image, rotation);
  const scale = Math.min(canvas.width / turned.width, canvas.height / turned.height);
  return { x: canvas.width / 2, y: canvas.height / 2, rotation, scale };
}

/** « Libre » started from a picture: its turned size, its longest side at most `side`. */
export const freeSizeFor = (image: Size, rotation: number, side: number): Size => {
  const t = rotatedSize(image, rotation);
  return fitSide({ width: Math.round(t.width), height: Math.round(t.height) }, side);
};

/** The growth of a « Libre » canvas holding `content`: its new size and the shift (dx, dy ≥ 0) to give every layer
 *  when it grew to the left or the top; null when the content already fits. Each side grows at most to `side`; when
 *  the room is short, both overflowing edges share it in proportion to their overflow. */
export function growFree(canvas: Size, content: Rect, side: number) {
  const axis = (length: number, start: number, end: number) => {
    const before = Math.max(0, Math.ceil(-start));
    const after = Math.max(0, Math.ceil(end - length));
    const room = Math.max(0, side - length);
    if (before + after <= room) return { length: length + before + after, shift: before };
    const b = before + after > 0 ? Math.floor((room * before) / (before + after)) : 0;
    return { length: length + room, shift: b };
  };
  const x = axis(canvas.width, content.x, content.x + content.w);
  const y = axis(canvas.height, content.y, content.y + content.h);
  if (x.length === canvas.width && y.length === canvas.height) return null;
  return { width: x.length, height: y.length, dx: x.shift, dy: y.shift };
}
