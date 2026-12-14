// The book's dimensions and its stacking (spec § 4.2, T-005, T-007), in cm (1 unit = 1 cm). The book lies in the
// plane XY, its face toward +Z (the camera), the binding along Y at x = 0, the back board on the ground (z = 0).
//
// Leaves: the front board (leaf 0), the sheets (leaves 1…n, sheet i = leaf i + 1: page 2i + 1 on its recto, 2i + 2 on
// its verso), the back board (leaf n + 1). A leaf lies on the right or, turned, on the left. The book's position is
// the number of leaves on the left: 0 closed on its cover, 1 the first spread (front endpaper | page 1), …, n + 1 the
// last spread (page 2n | back endpaper), n + 2 closed on its back cover.
import type { CoverGeometry, RenderPreset } from '@slopesque/book';

export interface BookDims {
  /** The page. */
  W: number;
  H: number;
  /** The board: overhang, thickness, corner radius, size; the hinge's groove. */
  o: number;
  tc: number;
  rc: number;
  boardW: number;
  boardH: number;
  hinge: number;
  /** A sheet's thickness as drawn (at least what gives the thinnest block), the sheets, the leaves, the block. */
  ts: number;
  sheets: number;
  leaves: number;
  block: number;
  /** The spine's width: two boards, the block and the room between. */
  spine: number;
  /** The boards turn about the axis x = 0, z = pivot (the middle of the spine). */
  pivot: number;
  /** The cover's wrap, as its texture was drawn (cm): beyond the face, the board's edge then the band inside. */
  wrap: number;
  wrapEdge: number;
}

/** The dimensions of a book of this trim size and this many sheets, from the preset. */
export function bookDims(
  trimMm: { w: number; h: number },
  sheets: number,
  cover: CoverGeometry,
  b: RenderPreset['book'],
): BookDims {
  const W = trimMm.w / 10;
  const H = trimMm.h / 10;
  const n = Math.max(1, sheets);
  const ts = Math.max(b.sheetThicknessCm, b.minBlockCm / n);
  const block = n * ts;
  const tc = b.boardThicknessCm;
  return {
    W,
    H,
    o: b.overhangCm,
    tc,
    rc: b.boardRadiusCm,
    boardW: W + b.overhangCm,
    boardH: H + 2 * b.overhangCm,
    hinge: b.hingeCm,
    ts,
    sheets: n,
    leaves: n + 2,
    block,
    spine: 2 * tc + block + b.spineGapCm,
    pivot: tc + block / 2,
    wrap: cover.wrapMm / 10,
    wrapEdge: cover.boardMm / 10,
  };
}

export type LeafKind = 'front' | 'sheet' | 'back';
export const leafKind = (d: BookDims, leaf: number): LeafKind =>
  leaf === 0 ? 'front' : leaf === d.leaves - 1 ? 'back' : 'sheet';

/** A leaf's width in its own frame (a board overhangs the page). */
export const leafWidth = (d: BookDims, leaf: number): number => (leafKind(d, leaf) === 'sheet' ? d.W : d.boardW);

/** A leaf's size in its frame. */
export const leafSize = (d: BookDims, leaf: number): { w: number; h: number } =>
  leafKind(d, leaf) === 'sheet' ? { w: d.W, h: d.H } : { w: d.boardW, h: d.boardH };

/** The sheets on each side when `left` leaves are on the left: the boards are not sheets. */
export function sheetsBySide(d: BookDims, left: number): { left: number; right: number } {
  const l = Math.min(d.sheets, Math.max(0, left - 1));
  return { left: l, right: d.sheets - l };
}

/** The top of a block of `count` sheets: a resting sheet lies there (T-007: on its block, over the board). */
export const restZ = (d: BookDims, count: number): number => d.tc + count * d.ts;

/** The page slots of the book: 0 the front cover's surface, 1…2n the interior pages, 2n + 1 the back cover's. */
export const coverFrontSlot = 0;
export const coverBackSlot = (d: BookDims): number => 2 * d.sheets + 1;

/** What a spread shows: its two pages' slots (null where an endpaper or nothing is), or the cover it is closed on. */
export interface SpreadView {
  closed: 'front' | 'back' | null;
  left: number | null;
  right: number | null;
}

export function spreadView(d: BookDims, position: number): SpreadView {
  if (position <= 0) return { closed: 'front', left: null, right: null };
  if (position >= d.leaves) return { closed: 'back', left: null, right: null };
  const left = position === 1 ? null : 2 * (position - 1);
  const right = position === d.leaves - 1 ? null : 2 * position - 1;
  return { closed: null, left, right };
}

/** The pages a spread shows, or its cover (for the full definition of its textures). */
export function spreadSlots(d: BookDims, position: number): number[] {
  const v = spreadView(d, position);
  if (v.closed === 'front') return [coverFrontSlot];
  if (v.closed === 'back') return [coverBackSlot(d)];
  return [v.left, v.right].filter((s): s is number => s !== null);
}

/** The position that shows a page (`#page-7`): its spread; out of the book, null. */
export function positionOfPage(d: BookDims, page: number): number | null {
  if (!Number.isInteger(page) || page < 1 || page > 2 * d.sheets) return null;
  return Math.floor(page / 2) + 1;
}

/** The page an address names for a position: the spread's left page, or its right one on the first spread. */
export function pageOfPosition(d: BookDims, position: number): number | null {
  const v = spreadView(d, position);
  return v.left ?? v.right;
}
