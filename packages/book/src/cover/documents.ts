// The spine and the endpapers as small drawings (add-book-app design.md § 7), made here and rendered like the pages
// (300 dpi, « Fixe »): the spine its colour and its text turned a quarter — a French book's read from the bottom up,
// an English one's from the top down —, the endpaper its colour and, when it has one, its picture covering it. Their
// layers have fixed ids: the same book, the same drawing (the render cache's key).
import {
  addLayer,
  blankDrawing,
  coverBox,
  FULL_PROFILE,
  makeImage,
  makeText,
  textFontOf,
  type DrawAsset,
  type DrawDocument,
  type Layer,
} from '../draw-seam.js';
import { PX_PER_PT } from '../print-check/measure.js';
import type { Book } from '../schema/book.js';
import { px } from '../units.js';
import { endpaperLook, endpaperSizeMm } from './endpapers.js';
import { spineLayout, spineSizeMm } from './spine.js';

export const SPINE_TEXT_ID = 'spine-text';
export const ENDPAPER_PICTURE_ID = 'endpaper-picture';

const sizePx = (mm: { w: number; h: number }) => ({
  w: Math.max(1, Math.round(px(mm.w))),
  h: Math.max(1, Math.round(px(mm.h))),
});
const opaque = (hex: string) => `${hex}ff`;

/** The spine's drawing size (px at 300 dpi). */
export const spineSizePx = (book: Pick<Book, 'pages' | 'cover' | 'format' | 'binding'>) => sizePx(spineSizeMm(book));

/** An endpaper's drawing size (px at 300 dpi). */
export const endpaperSizePx = (book: Pick<Book, 'format' | 'binding' | 'cover'>) => sizePx(endpaperSizeMm(book));

function withLayer(doc: DrawDocument, layer: Layer): DrawDocument {
  const r = addLayer(doc, layer, FULL_PROFILE);
  return r.ok ? r.doc : doc;
}

/** The spine's drawing: `widthMm` × its length, its colour, its text (none when it has no text, or is plain). */
export function spineDocument(
  book: Pick<Book, 'pages' | 'cover' | 'format' | 'binding' | 'title' | 'author' | 'spine' | 'defaults' | 'language'>,
  coverBackground: string | null,
): DrawDocument {
  const s = spineLayout(book, coverBackground);
  const size = spineSizePx(book);
  const doc = blankDrawing(size, opaque(s.color));
  if (!s.text) return doc;
  const font = textFontOf(s.font) ?? 'inter';
  const style = {
    text: s.text,
    font,
    size: s.sizePt * PX_PER_PT,
    weight: 700,
    italic: false,
    align: 'center' as const,
  };
  const rotation = book.language === 'en' ? 90 : -90;
  const text = makeText(doc, style, { x: size.w / 2, y: size.h / 2, rotation });
  return withLayer(doc, { ...text, id: SPINE_TEXT_ID, name: 'Tranche', fill: opaque(s.ink), locked: true });
}

/** An endpaper's drawing: its colour, and its picture covering it when it has one and its record is given. */
export function endpaperDocument(
  book: Pick<Book, 'endpapers' | 'format' | 'binding' | 'cover'>,
  coverBackground: string | null,
  picture: DrawAsset | null = null,
): DrawDocument {
  const look = endpaperLook(book, coverBackground);
  const size = endpaperSizePx(book);
  const doc = blankDrawing(size, opaque(look.color));
  if (!look.assetId || !picture) return doc;
  const withAsset = { ...doc, assets: { [look.assetId]: picture } };
  const image = makeImage(withAsset, { asset: look.assetId, w: picture.w, h: picture.h }, { x: 0, y: 0 });
  const placed = withLayer(withAsset, { ...image, id: ENDPAPER_PICTURE_ID, name: 'Gardes' });
  const covered = coverBox(placed, ENDPAPER_PICTURE_ID, { x: 0, y: 0, w: size.w, h: size.h });
  return { ...covered, layers: covered.layers.map(l => ({ ...l, locked: true })) };
}
