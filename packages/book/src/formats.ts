// The three formats, the margin profiles, and the geometry of a page and of a cover: what the editor draws as marks
// and the print check measures. Millimetres in the page's frame; `px()` turns a size into the drawing's pixels.
import { px } from './units.js';
import type { BookFormat, BookShape, CoverGeometry, MarginProfile } from './schema/format.js';

/** The finished sizes, as print-on-demand children's albums have them: 8.5″ square, 8 × 10″ portrait, 10 × 8″ landscape. */
export const TRIM_MM: Readonly<Record<BookShape, { w: number; h: number }>> = {
  square: { w: 216, h: 216 },
  portrait: { w: 203, h: 254 },
  landscape: { w: 254, h: 203 },
};

/** Safety margins by profile: Screen is roomy, Print is what a real print needs. */
export const SAFE_MM: Readonly<Record<MarginProfile, { outer: number; inner: number }>> = {
  screen: { outer: 5, inner: 8 },
  print: { outer: 10, inner: 13 },
};

export const BLEED_MM = 3;

export const COVER_GEOMETRY: CoverGeometry = { overhangMm: 3.5, wrapMm: 15, hingeMm: 8, boardMm: 2.5 };

/** A sheet of paper, as printed, and the room left between the board and the block. */
export const SHEET_MM = 0.12;
export const SPINE_GAP_MM = 0.5;
/** The thinnest block there is, however few sheets. */
export const MIN_BLOCK_MM = 2.5;

/** A new book's format. */
export const makeFormat = (shape: BookShape, marginProfile: MarginProfile): BookFormat => ({
  shape,
  trimMm: { ...TRIM_MM[shape] },
  bleedMm: BLEED_MM,
  marginProfile,
  safeMm: { ...SAFE_MM[marginProfile] },
});

/** The format its shape and profile give (what a stored format is repaired to). */
export const canonicalFormat = (format: BookFormat): BookFormat => makeFormat(format.shape, format.marginProfile);

export const sameFormat = (a: BookFormat, b: BookFormat): boolean => JSON.stringify(a) === JSON.stringify(b);

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Size {
  w: number;
  h: number;
}

const inset = (r: Rect, left: number, top: number, right: number, bottom: number): Rect => ({
  x: r.x + left,
  y: r.y + top,
  w: r.w - left - right,
  h: r.h - top - bottom,
});

/** Where the binding is: an odd interior page is on the right (its spine side is its left), an even one on the left. */
export type SpineSide = 'left' | 'right';
export const spineSideOf = (interiorNumber: number): SpineSide => (interiorNumber % 2 === 1 ? 'left' : 'right');

export interface PageGeometry {
  /** The whole working surface: the finished page and its bleed on the four edges. */
  surface: Size;
  /** The finished page: the cut. */
  trim: Rect;
  /** The safety zone. */
  safe: Rect;
}

/** An interior page's surface and marks (`spine`: the side of the binding). */
export function pageGeometry(format: BookFormat, spine: SpineSide): PageGeometry {
  const b = format.bleedMm;
  const { w, h } = format.trimMm;
  const surface = { w: w + 2 * b, h: h + 2 * b };
  const trim = { x: b, y: b, w, h };
  const { outer, inner } = format.safeMm;
  const safe = spine === 'left' ? inset(trim, inner, outer, outer, outer) : inset(trim, outer, outer, inner, outer);
  return { surface, trim, safe };
}

export interface CoverMarks {
  /** The whole working surface: the board's face and the wrap on its three free edges. */
  surface: Size;
  /** The board's face: its edge is drawn as a solid line. */
  board: Rect;
  /** Where the wrap folds inside, a board's thickness past the face (dashes). */
  fold: Rect;
  /** The hinge, along the spine: nothing important. */
  hinge: Rect;
  /** The safety zone, inside the board's edge. */
  safe: Rect;
}

/** A cover's surface and marks: the face (the page and the overhang on top, bottom and fore-edge, the binding side
 *  flush) with the wrap beyond its three free edges. Front cover: the spine is on the left; back cover: on the right. */
export function coverMarks(format: BookFormat, cover: CoverGeometry, role: 'cover-front' | 'cover-back'): CoverMarks {
  const { overhangMm: o, wrapMm: wrap, hingeMm: hinge, boardMm } = cover;
  const front = role === 'cover-front';
  const face = { w: format.trimMm.w + o, h: format.trimMm.h + 2 * o };
  const surface = { w: face.w + wrap, h: face.h + 2 * wrap };
  const board = { x: front ? 0 : wrap, y: wrap, w: face.w, h: face.h };
  const fold = front ? inset(board, 0, -boardMm, -boardMm, -boardMm) : inset(board, -boardMm, -boardMm, 0, -boardMm);
  const hingeZone = front
    ? { x: 0, y: wrap, w: hinge, h: face.h }
    : { x: wrap + face.w - hinge, y: wrap, w: hinge, h: face.h };
  const { outer, inner } = format.safeMm;
  const safe = front ? inset(board, inner, outer, outer, outer) : inset(board, outer, outer, inner, outer);
  return { surface, board, fold, hinge: hingeZone, safe };
}

/** The spine's width from the number of sheets (a sheet is two pages): the two boards, the block (not under
 *  `MIN_BLOCK_MM`) and the gap. */
export function spineWidthMm(sheets: number, cover: CoverGeometry): number {
  return 2 * cover.boardMm + Math.max(MIN_BLOCK_MM, sheets * SHEET_MM) + SPINE_GAP_MM;
}

/** The sheets of a book of `interiorPages` interior pages. */
export const sheetCount = (interiorPages: number): number => Math.ceil(interiorPages / 2);

/** A page's drawing size in pixels at 300 dpi. */
export const surfacePx = (surface: Size): Size => ({ w: Math.round(px(surface.w)), h: Math.round(px(surface.h)) });

/** The drawing size a page of this role must have (invariant: the finished size and its bleed, a cover's surface). */
export function pageSurfacePx(
  format: BookFormat,
  cover: CoverGeometry,
  role: 'cover-front' | 'cover-back' | 'interior' | 'filler',
): Size {
  if (role === 'cover-front' || role === 'cover-back') return surfacePx(coverMarks(format, cover, role).surface);
  return surfacePx(pageGeometry(format, 'left').surface);
}
