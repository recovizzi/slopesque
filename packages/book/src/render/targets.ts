// The pictures a book is rendered to (spec § 8 « Pipeline », T-156, T-090, T-091, T-252, F-191): for each place of the
// book — a cover, an interior page, the spine, an endpaper — and each target, the part of its drawing shown (a box of
// the drawing, in its pixels at 300 dpi), the longest side of the picture and its encoding. The web renders them with
// the drawing's renderer (`still({ box, maxSide })`); the engine, the exports and the publication read them.
//   screen, screen-hd   the 3D book's textures: the finished page (a hard cover: its whole surface, which wraps the board),
//                       2048 px or 3072 px (HD), WebP 0.90; screen-low: the same in 512 px (every page has one)
//   epub, epub-large    the finished page (a cover: its face), 1600 or 2048 px, JPEG
//   pdf-screen          the finished page (a cover: its face) at about 200 dpi, JPEG
//   print               1:1 (300 dpi): the finished page and its bleed on the top, bottom and outer edges (the side
//                       depends on the page's side of the binding); a hard cover: its whole surface
//   thumb               the page list's and the home's picture: what the reader sees (a cover: its face), 256 px
// A soft cover is a page like the interior ones (its binding's side on the spine): the same boxes. The endpapers: a
// hard cover's drawing whole; a soft cover's garde as a page drawn with its bleed on its four sides.
import { endpaperSizeMm } from '../cover/endpapers.js';
import {
  coverMarks,
  coverSpineSide,
  isSoft,
  pageGeometry,
  spineSideOf,
  surfacePx,
  type Casing,
  type Rect,
  type Size,
  type SpineSide,
} from '../geometry.js';
import { px } from '../units.js';
import type { Book } from '../schema/book.js';
import type { BookFormat } from '../schema/format.js';
import type { PageRole } from '../schema/page.js';

export const RENDER_TARGETS = [
  'screen',
  'screen-hd',
  'screen-low',
  'epub',
  'epub-large',
  'pdf-screen',
  'print',
  'thumb',
] as const;
export type RenderTarget = (typeof RENDER_TARGETS)[number];

export type RenderType = 'image/webp' | 'image/jpeg';

/** What to render of a drawing: its box (drawing px), the picture's longest side (null: 1:1), its encoding. */
export interface RenderSpec {
  target: RenderTarget;
  box: Rect;
  maxSide: number | null;
  type: RenderType;
  quality: number;
}

/** The textures' sides (T-090, T-092) and the WebP quality everywhere (T-091). */
export const SCREEN_SIDE = 2048;
export const HD_SIDE = 3072;
export const LOW_SIDE = 512;
export const THUMB_SIDE = 256;
export const EPUB_SIDE = 1600;
export const EPUB_LARGE_SIDE = 2048;
export const PDF_SCREEN_DPI = 200;
export const WEBP_QUALITY = 0.9;
export const JPEG_QUALITY = 0.9;
/** The printer's pictures: little loss (they are the book). */
export const PRINT_QUALITY = 0.95;

/** A place of the book: a cover, or an interior page by its number (1…n: odd on the right, even on the left). */
export type PagePlace = { role: 'cover-front' | 'cover-back' } | { role: 'interior'; number: number };

/** The place of the page at `index` of a book's pages (the cover, the interior pages, the back cover). */
export function placeOf(roles: readonly PageRole[], index: number): PagePlace {
  const role = roles[index];
  if (role === 'cover-front' || role === 'cover-back') return { role };
  return { role: 'interior', number: index };
}

/** A box in millimetres as whole pixels of the drawing, kept inside its surface. */
function pixels(r: Rect, surface: Size): Rect {
  const W = Math.round(px(surface.w)),
    H = Math.round(px(surface.h));
  const x0 = Math.max(0, Math.round(px(r.x))),
    y0 = Math.max(0, Math.round(px(r.y)));
  const x1 = Math.min(W, Math.round(px(r.x + r.w))),
    y1 = Math.min(H, Math.round(px(r.y + r.h)));
  return { x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0) };
}

const whole = (surface: Size): Rect => ({ x: 0, y: 0, w: surface.w, h: surface.h });

/** The longest side, in pixels, of a box of `mm` at `dpi`. */
const atDpi = (mm: Size, dpi: number) => Math.round((Math.max(mm.w, mm.h) / 25.4) * dpi);

/** The box (mm) a target shows of a place: a hard cover's surface or face, the page's cut, or the cut and its bleed. */
function boxMm(format: BookFormat, casing: Casing, place: PagePlace, target: RenderTarget) {
  if (place.role !== 'interior' && !isSoft(casing)) {
    const m = coverMarks(format, casing, place.role);
    const face = target === 'epub' || target === 'epub-large' || target === 'pdf-screen' || target === 'thumb';
    return { box: face ? m.face : whole(m.surface), surface: m.surface };
  }
  const spine = place.role === 'interior' ? spineSideOf(place.number) : coverSpineSide(place.role);
  const g = pageGeometry(format, spine);
  return { box: target === 'print' ? printBoxMm(format, spine) : g.trim, surface: g.surface };
}

/** What the printer gets of an interior page (mm, in its drawing): the finished page and its bleed on the top, bottom
 *  and outer edges, cut on the binding's side (`spine`). */
export function printBoxMm(format: BookFormat, spine: SpineSide): Rect {
  const g = pageGeometry(format, spine);
  const b = format.bleedMm;
  const x = spine === 'left' ? g.trim.x : 0;
  return { x, y: 0, w: g.trim.w + b, h: g.surface.h };
}

/** The picture's longest side and encoding of a target (`mmBox`: the box's size, for the dpi of the PDF). */
function encoding(target: RenderTarget, mmBox: Size): Omit<RenderSpec, 'target' | 'box'> {
  const webp = (maxSide: number, quality = WEBP_QUALITY) => ({ maxSide, type: 'image/webp' as const, quality });
  const jpeg = (maxSide: number | null, quality = JPEG_QUALITY) => ({ maxSide, type: 'image/jpeg' as const, quality });
  switch (target) {
    case 'screen':
      return webp(SCREEN_SIDE);
    case 'screen-hd':
      return webp(HD_SIDE);
    case 'screen-low':
      return webp(LOW_SIDE);
    case 'thumb':
      return webp(THUMB_SIDE, 0.8);
    case 'epub':
      return jpeg(EPUB_SIDE);
    case 'epub-large':
      return jpeg(EPUB_LARGE_SIDE);
    case 'pdf-screen':
      return jpeg(atDpi(mmBox, PDF_SCREEN_DPI));
    case 'print':
      return jpeg(null, PRINT_QUALITY);
  }
}

/** What a target renders of the page at `place` (its drawing at the size its role has: geometry.ts). */
export function pageRenderSpec(format: BookFormat, casing: Casing, place: PagePlace, target: RenderTarget): RenderSpec {
  const { box, surface } = boxMm(format, casing, place, target);
  return { target, box: pixels(box, surface), ...encoding(target, box) };
}

/** What a target renders of the endpapers' drawing: a hard cover's all of it; a soft cover's garde, its finished page
 *  (the whole inner face of the cover leaf), and for the printer its bleed too (the back of the cover sheet). */
export function endpaperRenderSpec(book: Pick<Book, 'format' | 'binding' | 'cover'>, target: RenderTarget): RenderSpec {
  const mm = endpaperSizeMm(book);
  if (!isSoft(book) || target === 'print') return wholeRenderSpec(surfacePx(mm), target);
  const g = pageGeometry(book.format, 'left');
  return { target, box: pixels(g.trim, g.surface), ...encoding(target, g.trim) };
}

/** What a target renders of a drawing the book makes whole (the spine, a hard cover's endpaper): all of it. */
export function wholeRenderSpec(size: Size, target: RenderTarget): RenderSpec {
  const mmBox = { w: size.w / px(1), h: size.h / px(1) };
  return { target, box: { x: 0, y: 0, w: size.w, h: size.h }, ...encoding(target, mmBox) };
}
