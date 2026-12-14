// The spine and the endpapers as small drawings (add-book-app design.md § 7), made here and rendered like the pages
// (300 dpi, « Fixe »): the spine its colour and its text turned a quarter (read from top to bottom), the endpaper its
// colour and, when it has one, its picture covering it. Their layers have fixed ids: the same book, the same drawing.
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
import { spineLayout } from './spine.js';

export const SPINE_TEXT_ID = 'spine-text';
export const ENDPAPER_PICTURE_ID = 'endpaper-picture';

const sizePx = (mm: { w: number; h: number }) => ({
  w: Math.max(1, Math.round(px(mm.w))),
  h: Math.max(1, Math.round(px(mm.h))),
});
const opaque = (hex: string) => `${hex}ff`;

function withLayer(doc: DrawDocument, layer: Layer): DrawDocument {
  const r = addLayer(doc, layer, FULL_PROFILE);
  return r.ok ? r.doc : doc;
}

/** The spine's drawing: `widthMm` × the board's height, its colour, its text (none when it has no text). */
export function spineDocument(
  book: Pick<Book, 'pages' | 'cover' | 'format' | 'title' | 'author' | 'spine' | 'defaults'>,
  coverBackground: string | null,
): DrawDocument {
  const s = spineLayout(book, coverBackground);
  const size = sizePx({ w: s.widthMm, h: s.heightMm });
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
  const text = makeText(doc, style, { x: size.w / 2, y: size.h / 2, rotation: 90 });
  return withLayer(doc, { ...text, id: SPINE_TEXT_ID, name: 'Tranche', fill: opaque(s.ink), locked: true });
}

/** An endpaper's drawing: its colour, and its picture covering it when it has one and its record is given. */
export function endpaperDocument(
  book: Pick<Book, 'endpapers' | 'format' | 'cover'>,
  coverBackground: string | null,
  picture: DrawAsset | null = null,
): DrawDocument {
  const look = endpaperLook(book, coverBackground);
  const size = sizePx(endpaperSizeMm(book));
  const doc = blankDrawing(size, opaque(look.color));
  if (!look.assetId || !picture) return doc;
  const withAsset = { ...doc, assets: { [look.assetId]: picture } };
  const image = makeImage(withAsset, { asset: look.assetId, w: picture.w, h: picture.h }, { x: 0, y: 0 });
  const placed = withLayer(withAsset, { ...image, id: ENDPAPER_PICTURE_ID, name: 'Gardes' });
  const covered = coverBox(placed, ENDPAPER_PICTURE_ID, { x: 0, y: 0, w: size.w, h: size.h });
  return { ...covered, layers: covered.layers.map(l => ({ ...l, locked: true })) };
}
