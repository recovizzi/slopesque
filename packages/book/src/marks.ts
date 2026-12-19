// The marks a page shows in the editor (spec F-057, F-068, F-095): its trim (plain), its safety zone (dashed, in the
// accent), its bleed veiled on the four edges, the binding's side shaded; a hard cover's board edge, its wrap's fold,
// its hinge hatched and veiled, its safety zone; a soft cover's, an interior page's (its binding's side on the spine;
// a perfect bound cover's comfort score hatched there). In the drawing's pixels; painted and snapped to by the editor,
// never rendered. The page's host maps them to the editor's `HostMarks` (a line's kind to its style).
import { isCover, isSoft, placeMarks, placeOf, placeSpineSide, type Rect } from './geometry.js';
import type { Book } from './schema/book.js';
import { pxRect } from './units.js';

export interface MarkLine {
  axis: 'x' | 'y';
  at: number;
  kind: 'trim' | 'safe' | 'fold' | 'hinge';
}
export interface MarkZone {
  rect: Rect;
  kind: 'bleed' | 'gutter' | 'wrap' | 'hinge';
}
export interface PageMarkSet {
  lines: MarkLine[];
  zones: MarkZone[];
}

/** A rectangle's four sides as lines of `kind`. */
const sides = (r: Rect, kind: MarkLine['kind']): MarkLine[] => [
  { axis: 'x', at: r.x, kind },
  { axis: 'x', at: r.x + r.w, kind },
  { axis: 'y', at: r.y, kind },
  { axis: 'y', at: r.y + r.h, kind },
];

/** What is outside `inner` but inside `outer`: up to four bands. */
function frame(outer: Rect, inner: Rect, kind: MarkZone['kind']): MarkZone[] {
  const bands: Rect[] = [
    { x: outer.x, y: outer.y, w: outer.w, h: inner.y - outer.y },
    { x: outer.x, y: inner.y + inner.h, w: outer.w, h: outer.y + outer.h - (inner.y + inner.h) },
    { x: outer.x, y: inner.y, w: inner.x - outer.x, h: inner.h },
    { x: inner.x + inner.w, y: inner.y, w: outer.x + outer.w - (inner.x + inner.w), h: inner.h },
  ];
  return bands.filter(b => b.w > 0 && b.h > 0).map(rect => ({ rect, kind }));
}

/** The gutter's shade: a band along the binding, as wide as the binding's extra margin. */
const GUTTER_MM = 6;

const roles = (book: Book) => book.pages.map(p => p.role);

/** The marks of the page at `index` of the book (its number; 0 the front cover, the last the back cover). */
export function pageMarks(book: Book, index: number): PageMarkSet {
  const place = placeOf(roles(book), index);
  const m = placeMarks(book.format, book, place);
  const surface = { x: 0, y: 0, w: m.surface.w, h: m.surface.h };
  if (isCover(place.role) && !isSoft(book)) {
    const fold = m.fold ? sides(pxRect(m.fold), 'fold') : [];
    const hinge: MarkZone[] = m.hinge ? [{ rect: pxRect(m.hinge), kind: 'hinge' }] : [];
    return {
      lines: [...sides(pxRect(m.face), 'trim'), ...fold, ...sides(pxRect(m.safe), 'safe')],
      zones: [...frame(pxRect(surface), pxRect(m.face), 'wrap'), ...hinge],
    };
  }
  const t = m.face;
  const gutter: Rect =
    placeSpineSide(place) === 'left'
      ? { x: t.x, y: t.y, w: GUTTER_MM, h: t.h }
      : { x: t.x + t.w - GUTTER_MM, y: t.y, w: GUTTER_MM, h: t.h };
  // a perfect bound cover's comfort score along its spine, in place of the gutter's shade
  const along: MarkZone = m.hinge ? { rect: pxRect(m.hinge), kind: 'hinge' } : { rect: pxRect(gutter), kind: 'gutter' };
  return {
    lines: [...sides(pxRect(t), 'trim'), ...sides(pxRect(m.safe), 'safe')],
    zones: [...frame(pxRect(surface), pxRect(t), 'bleed'), along],
  };
}

/** The finished part of a page (its trim; a cover's face), in px: what the screen renders show. */
export const trimBoxPx = (book: Book, index: number): Rect =>
  pxRect(placeMarks(book.format, book, placeOf(roles(book), index)).face);
