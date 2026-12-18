// The marks a page shows in the editor (spec F-057, F-068, F-095): its trim (plain), its safety zone (dashed, in the
// accent), its bleed veiled on the four edges, the binding's side shaded; a hard cover's board edge, its wrap's fold,
// its hinge hatched and veiled, its safety zone; a soft cover's, an interior page's (its binding's side on the spine;
// a perfect bound cover's comfort score hatched there). In the drawing's pixels; painted and snapped to by the editor,
// never rendered. The shape is the editor's `PageMarks` (its host gives them as they are).
import {
  coverMarks,
  coverSpineSide,
  isSoft,
  pageGeometry,
  spineSideOf,
  type Rect,
  type SpineSide,
} from './geometry.js';
import type { Book } from './schema/book.js';
import { px } from './units.js';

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

const pxRect = (r: Rect): Rect => ({ x: px(r.x), y: px(r.y), w: px(r.w), h: px(r.h) });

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

/** The marks of the page at `index` of the book (its number; 0 the front cover, the last the back cover). */
export function pageMarks(book: Book, index: number): PageMarkSet {
  const role = book.pages[index]?.role ?? 'interior';
  const cover = role === 'cover-front' || role === 'cover-back';
  if (cover && !isSoft(book)) {
    const m = coverMarks(book.format, book, role);
    const surface = { x: 0, y: 0, w: m.surface.w, h: m.surface.h };
    const fold = m.fold ? sides(pxRect(m.fold), 'fold') : [];
    const hinge: MarkZone[] = m.hinge ? [{ rect: pxRect(m.hinge), kind: 'hinge' }] : [];
    return {
      lines: [...sides(pxRect(m.face), 'trim'), ...fold, ...sides(pxRect(m.safe), 'safe')],
      zones: [...frame(pxRect(surface), pxRect(m.face), 'wrap'), ...hinge],
    };
  }
  const spine: SpineSide = cover ? coverSpineSide(role) : spineSideOf(index);
  const g = pageGeometry(book.format, spine);
  const surface = { x: 0, y: 0, w: g.surface.w, h: g.surface.h };
  const gutter: Rect =
    spine === 'left'
      ? { x: g.trim.x, y: g.trim.y, w: GUTTER_MM, h: g.trim.h }
      : { x: g.trim.x + g.trim.w - GUTTER_MM, y: g.trim.y, w: GUTTER_MM, h: g.trim.h };
  // a perfect bound cover's comfort score along its spine, in place of the gutter's shade
  const hinge = cover ? coverMarks(book.format, book, role).hinge : null;
  const along: MarkZone = hinge ? { rect: pxRect(hinge), kind: 'hinge' } : { rect: pxRect(gutter), kind: 'gutter' };
  return {
    lines: [...sides(pxRect(g.trim), 'trim'), ...sides(pxRect(g.safe), 'safe')],
    zones: [...frame(pxRect(surface), pxRect(g.trim), 'bleed'), along],
  };
}

/** The finished part of a page (its trim; a cover's face), in px: what the screen renders show. */
export function trimBoxPx(book: Book, index: number): Rect {
  const role = book.pages[index]?.role ?? 'interior';
  if (role === 'cover-front' || role === 'cover-back') return pxRect(coverMarks(book.format, book, role).face);
  return pxRect(pageGeometry(book.format, spineSideOf(index)).trim);
}
