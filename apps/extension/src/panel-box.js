// @ts-check
// The floating panel's box (panel-core.js): where it opens, how it fits the page's window, and how a bottom corner's
// grip resizes it. Pure: the page's size is given.

/** The size at the first opening, its smallest, and its margin to the window's edges (px). */
export const DEFAULT_SIZE = { w: 780, h: 620 },
  MIN_SIZE = { w: 360, h: 420 },
  GAP = 12;

/** @typedef {{ w: number, h: number, x: number, y: number }} Box */

/** The first box: the default size, at the window's top right corner.
 *  @param {number} viewW @returns {Box} */
export const initialBox = viewW => ({ ...DEFAULT_SIZE, x: viewW - DEFAULT_SIZE.w - GAP, y: GAP });

/** The width a box may take in the window. @param {number} w @param {number} viewW */
const fitWidth = (w, viewW) => Math.max(MIN_SIZE.w, Math.min(w, viewW - 2 * GAP));

/** The box fitted to the window: no smaller than the minimum, no wider or taller than the window allows, its left edge
 *  in it (the top never moves).
 *  @param {Box} box @param {{ w: number, h: number }} view @returns {Box} */
export function fitBox(box, view) {
  const w = fitWidth(box.w, view.w),
    h = Math.max(MIN_SIZE.h, Math.min(box.h, view.h - 2 * GAP));
  return { w, h, x: Math.max(GAP, Math.min(box.x, view.w - w - GAP)), y: box.y };
}

/** The box at the size kept from last time, its right edge where it was.
 *  @param {Box} box @param {{ w: number, h: number }} size @returns {Box} */
export const keptSize = (box, size) => ({ w: size.w, h: size.h, x: box.x + box.w - size.w, y: box.y });

/** The box while a grip is dragged by (dx, dy) from where the drag started: the left grip (dir < 0) moves the left edge
 *  (never past the window's left margin), the right one the right edge; both move the bottom.
 *  @param {Box} start @param {number} dir @param {number} dx @param {number} dy @param {number} viewW @returns {Box} */
export function dragBox(start, dir, dx, dy, viewW) {
  const w = fitWidth(dir < 0 ? Math.min(start.w - dx, start.x + start.w - GAP) : start.w + dx, viewW);
  return { w, h: start.h + dy, x: dir < 0 ? start.x + start.w - w : start.x, y: start.y };
}
