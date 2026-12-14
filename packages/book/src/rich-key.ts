// The picture of a rich layer (spec § 5.4 invariant 9, D-13): made by the web from the layer's text, its box, its
// alignment, its fitting being on, the book's look (default font, size, colour, spacing), the book's own fonts and the
// renderer's version. Its key names all of that, so a picture is up to date exactly when its layer's `pictureKey` is
// the key of the layer now (`stalePictures`); the web keeps the key with the picture (`RichPlugin.key`). Pure and
// synchronous: a short hash of the canonical JSON (FNV-1a, two 32-bit lanes), not a cryptographic one.
import type { FontRef } from '@slopesque/shared';
import { richLayers, type DrawDocument, type RichLayer } from './draw-seam.js';
import { canonicalJson } from './page/build-hash.js';
import type { Book } from './schema/book.js';

/** The renderer's version: a new one makes every picture again. */
export const RICH_RASTER_VERSION = 1;

/** A book's text, as drawn by default: what a run that says nothing is written in. */
export interface BookTextLook {
  font: FontRef;
  /** Points. */
  size: number;
  /** `#rrggbb`. */
  color: string;
  /** A line's height, a factor of the size. */
  leading: number;
}

/** The line spacing of a book's text when a line says none. */
export const DEFAULT_LEADING = 1.3;

/** The book's look for its texts (its defaults). */
export const bookTextLook = (book: Book): BookTextLook => ({
  font: book.defaults.fontFamily,
  size: book.defaults.fontSizePt,
  color: book.defaults.textColor.toLowerCase(),
  leading: DEFAULT_LEADING,
});

/** What else a picture is made from: the book's look and its own fonts (family → file). */
export interface RichKeyContext {
  look: BookTextLook;
  fonts: readonly { family: string; assetId: string }[];
}

export const richKeyContext = (book: Book): RichKeyContext => ({
  look: bookTextLook(book),
  fonts: book.customFonts.map(f => ({ family: f.family, assetId: f.assetId })),
});

/** FNV-1a over the text's UTF-16 units, in two lanes of different seeds: 16 hex digits. */
function shortHash(text: string): string {
  let a = 0x811c9dc5,
    b = 0x01000193 ^ 0x5bd1e995;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193);
    b = Math.imul(b ^ c, 0x01000193 + 2);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}

/** The key of the picture this layer must have now. */
export function richPictureKey(layer: RichLayer, ctx: RichKeyContext): string {
  const made = {
    v: RICH_RASTER_VERSION,
    doc: layer.doc,
    w: layer.w,
    h: layer.h,
    valign: layer.valign,
    fit: layer.fit.on,
    look: ctx.look,
    fonts: ctx.fonts,
  };
  return `r${RICH_RASTER_VERSION}-${shortHash(canonicalJson(made))}`;
}

/** The rich layers of the drawing whose picture is missing or no longer theirs. */
export const stalePictures = (doc: DrawDocument, ctx: RichKeyContext): RichLayer[] =>
  richLayers(doc).filter(l => l.picture === null || l.pictureKey !== richPictureKey(l, ctx));
