// A block's top where it dips into the gutter, pure: its top page dips `drop · (1 − u)²` (u = x / reach: the
// leaves' own curve, `diveAt` of leaf-pose.ts), but the page is drawn on its grid — straight between two of its
// columns, under that curve — while the block's own grid is finer near the binding: a block following the curve rose
// over its page between two columns, a pale band along the inner side of the page (the coarser the grid, the wider:
// the low and medium levels). So the block's top takes the page's dip as the page's grid draws it. The blocks' vertex
// shader does the same (`blockMaterial` of scene/materials.ts; checked on the GPU: `gutterEquivalence` of the lab).
import { diveAt } from './leaf-pose.js';

/** The page's dip at `x` cm from the binding (≤ 0), as the smooth curve: what is left of `drop` where the page has
 *  not yet reached its height. */
export const pageDip = (x: number, drop: number, reach: number): number => drop * (1 - diveAt(x, reach));

/** The block's dip at `x` cm from the binding: the page's, straight between its grid's columns (`columns` over the
 *  page's width `w`). */
export function blockDip(x: number, drop: number, reach: number, w: number, columns: number): number {
  const cell = w / Math.max(1, columns);
  const a = Math.floor(Math.abs(x) / cell) * cell;
  const k = (Math.abs(x) - a) / cell;
  return pageDip(a, drop, reach) * (1 - k) + pageDip(a + cell, drop, reach) * k;
}

/** The columns of a block's box (x ∈ [0, 1] from the binding): closer near the binding, where its top dips. */
export const BLOCK_COLUMNS = 24;
export const blockColumnAt = (i: number): number => (i / BLOCK_COLUMNS) ** 2;
