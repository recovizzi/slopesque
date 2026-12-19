// The endpapers (spec F-062, F-062b): the boards' inner faces. « Auto »: the front cover's background lightened; a
// colour; or a picture (an asset of the book), laid over the auto colour. Pasted on the board, they cover its wrap but
// for 3 mm on its three free edges. A soft cover (stapled or perfect bound) has no board and no turn-in: they are its
// endpaper, the whole back of the cover sheet edge to edge — drawn like a page, the finished page and its bleed on the
// four sides; a screen shows its finished page, the printer gets its bleed too (render/targets.ts). Seen flat, in the
// open book's spreads of the PDF and the EPUB, an endpaper is a page: its face at the finished size.
import { isSoft, pageGeometry, type Rect } from '../geometry.js';
import type { Book } from '../schema/book.js';
import { lighten, solidOf } from './colour.js';

/** How far « auto » lightens the cover's background towards white. */
export const ENDPAPER_LIGHTEN = 0.6;
/** The wrap left visible around an endpaper, on the board's three free edges (mm). */
export const ENDPAPER_REVEAL_MM = 3;

export interface EndpaperLook {
  mode: Book['endpapers']['mode'];
  /** `#rrggbb`: the endpaper's colour (under its picture, if it has one). */
  color: string;
  /** Its picture (null: none). */
  assetId: string | null;
}

/** The book's endpapers, its front cover's background `#rrggbbaa` (null: none, white paper). */
export function endpaperLook(book: Pick<Book, 'endpapers'>, coverBackground: string | null): EndpaperLook {
  const auto = lighten(solidOf(coverBackground), ENDPAPER_LIGHTEN);
  const e = book.endpapers;
  if (e.mode === 'color') return { mode: 'color', color: solidOf(e.color), assetId: null };
  return { mode: e.mode, color: auto, assetId: e.mode === 'image' ? e.assetId : null };
}

/** An endpaper's drawing size (mm): the board's face less what is left of the wrap on its three free edges; a soft
 *  cover's endpaper, the finished page and its bleed. */
export const endpaperSizeMm = (book: Pick<Book, 'format' | 'binding' | 'cover'>): { w: number; h: number } =>
  isSoft(book)
    ? { ...pageGeometry(book.format, 'left').surface }
    : {
        w: book.format.trimMm.w + book.cover.overhangMm - ENDPAPER_REVEAL_MM,
        h: book.format.trimMm.h + 2 * (book.cover.overhangMm - ENDPAPER_REVEAL_MM),
      };

/** What a flat view of the open book (the screen PDF's spreads, the EPUB) shows of an endpaper's drawing (mm): its face
 *  at the finished page's size — a soft cover's finished page; a hard cover's, centred on what the board shows. */
export function endpaperFaceMm(book: Pick<Book, 'format' | 'binding' | 'cover'>): Rect {
  const trim = book.format.trimMm;
  if (isSoft(book)) return { ...pageGeometry(book.format, 'left').trim };
  const all = endpaperSizeMm(book);
  return { x: (all.w - trim.w) / 2, y: (all.h - trim.h) / 2, w: trim.w, h: trim.h };
}
