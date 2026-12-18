// The three formats, the margin profiles, and the geometry of a page and of a cover: what the editor draws as marks
// and the print check measures. Millimetres in the page's frame; `px()` turns a size into the drawing's pixels.
import { px } from './units.js';
import type { Binding, BookFormat, BookShape, CoverGeometry, MarginProfile } from './schema/format.js';
import type { PageRole } from './schema/page.js';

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
export const MIN_BLOCK_MM = 1.5;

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

/** What a cover's drawing depends on besides the format: the binding, and a hard cover's board. */
export interface Casing {
  binding: Binding;
  cover: CoverGeometry;
}

/** A binding, or what carries one (a book, a casing, a manifest). */
export type BindingOf = Binding | { binding: Binding };
const bindingKind = (b: BindingOf): Binding['kind'] => ('kind' in b ? b.kind : b.binding.kind);

/** No board, no overhang: covers that bend like the pages (« Non relié (agrafé) » and « Dos carré collé »). */
export const isSoft = (b: BindingOf): boolean => bindingKind(b) !== 'hardcover';
/** Saddle stitched (« Non relié (agrafé) »): signatures of four pages, staples, too thick past 64 pages. */
export const isStapled = (b: BindingOf): boolean => bindingKind(b) === 'softcover';
/** A spine to print and to show (« Relié » and « Dos carré collé »). */
export const hasSpine = (b: BindingOf): boolean => bindingKind(b) !== 'softcover';

export type CoverRole = 'cover-front' | 'cover-back';
/** The front or the back cover. */
export const isCover = (role: PageRole | undefined): role is CoverRole =>
  role === 'cover-front' || role === 'cover-back';

/** The side of the binding on a cover: the front cover's left, the back cover's right. */
export const coverSpineSide = (role: CoverRole): SpineSide => (role === 'cover-front' ? 'left' : 'right');

/** A place of the book: a cover, or an interior page by its number (1…n: odd on the right, even on the left). */
export type PagePlace = { role: CoverRole } | { role: 'interior'; number: number };

/** The place of the page at `index` of a book's pages (the cover, the interior pages, the back cover). */
export function placeOf(roles: readonly PageRole[], index: number): PagePlace {
  const role = roles[index];
  return isCover(role) ? { role } : { role: 'interior', number: index };
}

/** The side of the binding of a place. */
export const placeSpineSide = (place: PagePlace): SpineSide =>
  place.role === 'interior' ? spineSideOf(place.number) : coverSpineSide(place.role);

export interface CoverMarks {
  /** The whole working surface: a hard cover's board face and its wrap on its three free edges; a soft cover's
   *  finished page and its bleed on the four edges, as an interior page's. */
  surface: Size;
  /** The finished face: a hard cover's board (its edge drawn as a solid line), a soft cover's cut. */
  face: Rect;
  /** A hard cover's wrap fold, a board's thickness past the face (dashes); null: a soft cover. */
  fold: Rect | null;
  /** Along the spine, nothing important there: a hard cover's hinge, a perfect bound cover's comfort score; null: a
   *  stapled cover (it folds like a page). */
  hinge: Rect | null;
  /** The safety zone, inside the face's edge. */
  safe: Rect;
}

/** A cover's surface and marks. A hard cover: the board's face (the page and the overhang on top, bottom and fore-edge,
 *  the binding side flush) with the wrap beyond its three free edges. A soft cover: a page like the interior ones,
 *  its binding's side on the spine (a perfect bound one's comfort score along it). Front cover: the spine is on the left; back cover: on the right. */
export function coverMarks(format: BookFormat, casing: Casing, role: CoverRole): CoverMarks {
  const front = role === 'cover-front';
  if (isSoft(casing)) {
    const g = pageGeometry(format, coverSpineSide(role));
    const t = g.trim;
    const hinge = !hasSpine(casing)
      ? null
      : front
        ? { x: t.x, y: t.y, w: PERFECT_HINGE_MM, h: t.h }
        : { x: t.x + t.w - PERFECT_HINGE_MM, y: t.y, w: PERFECT_HINGE_MM, h: t.h };
    return { surface: g.surface, face: t, fold: null, hinge, safe: g.safe };
  }
  const { overhangMm: o, wrapMm: wrap, hingeMm: hinge, boardMm } = casing.cover;
  const size = { w: format.trimMm.w + o, h: format.trimMm.h + 2 * o };
  const surface = { w: size.w + wrap, h: size.h + 2 * wrap };
  const face = { x: front ? 0 : wrap, y: wrap, w: size.w, h: size.h };
  const fold = front ? inset(face, 0, -boardMm, -boardMm, -boardMm) : inset(face, -boardMm, -boardMm, 0, -boardMm);
  const hingeZone = front
    ? { x: 0, y: wrap, w: hinge, h: size.h }
    : { x: wrap + size.w - hinge, y: wrap, w: hinge, h: size.h };
  const { outer, inner } = format.safeMm;
  const safe = front ? inset(face, inner, outer, outer, outer) : inset(face, outer, outer, inner, outer);
  return { surface, face, fold, hinge: hingeZone, safe };
}

/** The surface and marks of any place, in a cover's terms: a cover's own; an interior page's surface, its cut as its
 *  face, its safety zone, no fold and no hinge. */
export function placeMarks(format: BookFormat, casing: Casing, place: PagePlace): CoverMarks {
  if (place.role !== 'interior') return coverMarks(format, casing, place.role);
  const g = pageGeometry(format, spineSideOf(place.number));
  return { surface: g.surface, face: g.trim, fold: null, hinge: null, safe: g.safe };
}

/** The spine's width from the number of sheets (a sheet is two pages): the two boards, the block (not under
 *  `MIN_BLOCK_MM`) and the gap. */
export function spineWidthMm(sheets: number, cover: CoverGeometry): number {
  return 2 * cover.boardMm + Math.max(MIN_BLOCK_MM, sheets * SHEET_MM) + SPINE_GAP_MM;
}

/** « Dos carré collé », as printers make it (the sources: the change's research on perfect binding): an interior
 *  page's thickness (half the sheet's: the same paper whatever the binding), the cover's (both sides of the block),
 *  the fewest interior pages a glued spine holds, the narrowest spine that takes a title (below, it stays plain) and
 *  its text's margin on each edge, the comfort scores on the covers along the spine (nothing important there), and the
 *  glue's band on each side of the spine on the back of the cover sheet (left blank in print). */
export const PERFECT_PAGE_MM = SHEET_MM / 2;
export const PERFECT_COVER_MM = 0.6;
export const PERFECT_MIN_PAGES = 32;
export const SPINE_TEXT_MIN_MM = 5;
export const SPINE_TEXT_MARGIN_MM = 1.5;
export const PERFECT_HINGE_MM = 6;
export const PERFECT_GLUE_MM = 4.5;

/** A perfect bound book's spine (mm): its interior pages' thickness (`pageMm` each: ours, or a printer's paper) and
 *  the cover's around the block. */
export const perfectSpineMm = (interiorPages: number, pageMm = PERFECT_PAGE_MM): number =>
  Math.max(0, interiorPages) * pageMm + PERFECT_COVER_MM;

/** The sheets of a book of `interiorPages` interior pages. */
export const sheetCount = (interiorPages: number): number => Math.ceil(interiorPages / 2);

/** A page's drawing size in pixels at 300 dpi. */
export const surfacePx = (surface: Size): Size => ({ w: Math.round(px(surface.w)), h: Math.round(px(surface.h)) });

/** The drawing size a page of this role must have (invariant: the finished size and its bleed, a cover's surface). */
export function pageSurfacePx(format: BookFormat, casing: Casing, role: PageRole): Size {
  if (isCover(role)) return surfacePx(coverMarks(format, casing, role).surface);
  return surfacePx(pageGeometry(format, 'left').surface);
}
