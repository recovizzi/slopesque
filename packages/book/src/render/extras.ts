// The spine and the endpapers (spec T-154, F-062, F-063, F-064, F-069b): small drawings the book makes from its
// skeleton, rendered by the same renderer as its pages. The spine: a plain colour — the book's own, else the front
// cover's background — and the title (and the author when there is room) written up its length in the book's font,
// smaller on a thin spine, cut short with « … » on a very thin one. An endpaper: the front cover's background
// lightened (auto), a colour, or a picture covering it.
import { bookText, blankDrawing, coverImage, type Asset, type DrawDocument, type TextFont } from '../draw-seam.js';
import { spineWidthMm, type Size } from '../formats.js';
import { px } from '../units.js';
import type { Book, FontRef } from '../schema/book.js';

/** A book's paper where a drawing has none (a JPEG has no transparency, and a book's paper is white). */
export const BLANK_PAPER = '#ffffff';

/** Under this width (mm), the spine's text is too small to read: the title alone, reduced, then cut short. */
export const SPINE_READABLE_MM = 6;
/** A character's width, as a share of the text's size (a font's average). */
const CHAR_WIDTH = 0.55;

/** The interior sheets of a book (its pages less its two covers, two per sheet). */
export const sheetsOf = (book: Pick<Book, 'pages'>): number => Math.max(1, Math.ceil((book.pages.length - 2) / 2));

/** The spine's size in pixels at 300 dpi: its width from the sheets, its height the boards'. */
export function spineSize(book: Pick<Book, 'pages' | 'cover' | 'format'>): Size {
  const w = spineWidthMm(sheetsOf(book), book.cover);
  const h = book.format.trimMm.h + 2 * book.cover.overhangMm;
  return { w: Math.round(px(w)), h: Math.round(px(h)) };
}

/** An endpaper's size: the finished page. */
export const endpaperSize = (book: Pick<Book, 'format'>): Size => ({
  w: Math.round(px(book.format.trimMm.w)),
  h: Math.round(px(book.format.trimMm.h)),
});

const hex = (c: string) => /^#[0-9a-f]{6}/i.exec(c)?.[0].toLowerCase() ?? null;
const channels = (c: string) => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** A colour (`#rrggbb` or `#rrggbbaa`) mixed with white by `k` (0: itself, 1: white). */
export function lighten(colour: string, k: number): string {
  const c = hex(colour) ?? BLANK_PAPER;
  return toHex(channels(c).map(v => v + (255 - v) * k));
}

/** Dark ink on a light colour, light ink on a dark one. */
export function inkOn(colour: string): string {
  const [r, g, b] = channels(hex(colour) ?? BLANK_PAPER);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 150 ? '#222222' : '#fff8ec';
}

/** A book's font as a text layer names it. */
export const textFontOf = (f: FontRef): TextFont => (f.kind === 'builtin' ? f.key : `book:${f.family}`);

/** The background of a drawing as `#rrggbb` (none: white paper). */
export const paperOf = (doc: Pick<DrawDocument, 'canvas'>): string => hex(doc.canvas.background ?? '') ?? BLANK_PAPER;

/** The drawing on the blank paper when it has none (what every render draws). */
export const onPaper = (doc: DrawDocument): DrawDocument =>
  doc.canvas.background ? doc : { ...doc, canvas: { ...doc.canvas, background: `${BLANK_PAPER}ff` } };

/** What the spine shows: its colour and words, their size (px) and whether they were cut short. */
export interface SpineText {
  colour: string;
  text: string;
  size: number;
  cut: boolean;
}

/** The spine's colour and words (`coverPaper`: the front cover's background). */
export function spineText(
  book: Pick<Book, 'spine' | 'title' | 'author' | 'pages' | 'cover' | 'format'>,
  coverPaper: string,
): SpineText {
  const custom = book.spine.mode === 'custom' ? book.spine : null;
  const colour = hex(custom?.color ?? '') ?? hex(coverPaper) ?? BLANK_PAPER;
  const { w, h } = spineSize(book);
  const thin = w < px(SPINE_READABLE_MM);
  const size = w * (thin ? 0.45 : 0.42);
  const room = h * 0.86;
  const fits = (t: string, s: number) => t.length * s * CHAR_WIDTH <= room;
  const full = custom ? custom.text : `${book.title} · ${book.author}`;
  let text = custom || (!thin && fits(full, size)) ? full : book.title;
  let s = size;
  // a long title: reduced down to two thirds, then cut short
  while (!fits(text, s) && s > size * 0.67) s *= 0.95;
  let cut = false;
  while (!fits(text, s) && text.length > 2) {
    text = `${text.slice(0, -2).trimEnd()}…`;
    cut = true;
  }
  return { colour, text, size: Math.round(s), cut };
}

/** The spine as a drawing: its colour, its words up its length (a French book reads them from the bottom up, an
 *  English one from the top down). */
export function spineDrawing(book: Book, coverPaper: string): DrawDocument {
  const s = spineText(book, coverPaper);
  const size = spineSize(book);
  const doc = blankDrawing(size, `${s.colour}ff`);
  if (!s.text.trim()) return doc;
  const font = textFontOf(book.defaults.fontFamily);
  const rotation = book.language === 'en' ? 90 : -90;
  const at = { x: size.w / 2, y: size.h / 2, rotation };
  const layer = bookText(doc, { text: s.text, font, size: s.size, colour: `${inkOn(s.colour)}ff`, bold: true }, at);
  // its own id: the same book makes the same drawing (the render cache's key)
  return { ...doc, layers: [{ ...layer, id: 'spine-text' }] };
}

/** An endpaper's picture, when the book has one: its blob id and stored size. */
export interface EndpaperImage {
  id: string;
  asset: Asset;
}

/** How light the automatic endpapers are made from the cover's colour. */
export const ENDPAPER_LIGHTEN = 0.72;

/** An endpaper as a drawing (`coverPaper`: the front cover's background; `image`: the book's picture, read by the
 *  host). Both endpapers are the same. */
export function endpaperDrawing(
  book: Pick<Book, 'endpapers' | 'format'>,
  coverPaper: string,
  image: EndpaperImage | null,
): DrawDocument {
  const e = book.endpapers;
  const colour = e.mode === 'color' ? (hex(e.color) ?? BLANK_PAPER) : lighten(coverPaper, ENDPAPER_LIGHTEN);
  const doc = blankDrawing(endpaperSize(book), `${colour}ff`);
  return e.mode === 'image' && image ? coverImage(doc, image) : doc;
}
