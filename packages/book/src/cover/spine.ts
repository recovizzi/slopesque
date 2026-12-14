// The spine (spec F-063, F-064, F-069b): its width from the sheets (formats.ts `spineWidthMm`), said « 7 mm pour 14
// pages »; its text — « Titre · Auteur » (auto), or the text chosen — written along it, vertical, in the book's font;
// its colour — the front cover's background (auto), or the colour chosen. The text's size follows the width; a text
// too long for the spine's length loses the author first (auto), then gets smaller down to a least size, then is cut
// with « … ». Under 6 mm the spine is too thin for a readable title: an alert says it.
import type { FontRef } from '@slopesque/shared';
import { sheetCount, spineWidthMm } from '../formats.js';
import { frNumber } from '../print-check/messages.js';
import type { Book } from '../schema/book.js';
import { inkOn, solidOf } from './colour.js';

/** Under this width, the spine is too thin for a readable title. */
export const MIN_SPINE_MM = 6;
/** The text's em, a share of the spine's width; its size bounds, in points. */
export const SPINE_EM = 0.5;
export const SPINE_MAX_PT = 14;
export const SPINE_MIN_PT = 6;
/** Left free at each end of the spine (mm). */
export const SPINE_END_MM = 10;
/** A glyph's average advance, a share of the em (the drawing's estimate of a text without its font). */
export const GLYPH_EM = 0.55;

const MM_PER_PT = 25.4 / 72;

export interface SpineLayout {
  widthMm: number;
  /** Its length: the board's height. */
  heightMm: number;
  /** « 7 mm pour 14 pages ». */
  label: string;
  /** What is written: the text wanted, maybe without its author, maybe cut with « … ». */
  text: string;
  /** The text wanted: « Titre · Auteur », or the one chosen. */
  wanted: string;
  sizePt: number;
  /** Smaller than the width gives, to hold the text. */
  reduced: boolean;
  /** Cut with « … ». */
  truncated: boolean;
  font: FontRef;
  /** `#rrggbb`: its colour, and its text's. */
  color: string;
  ink: string;
  /** Where the colour comes from: the front cover's background, or chosen. */
  colorFrom: 'cover' | 'chosen';
  /** Under `MIN_SPINE_MM`. */
  thin: boolean;
}

/** The interior pages of the book (its covers apart). */
export const interiorCount = (book: Pick<Book, 'pages'>): number => Math.max(0, book.pages.length - 2);

/** The book's sheets (two interior pages each). */
export const sheetsOf = (book: Pick<Book, 'pages'>): number => sheetCount(interiorCount(book));

/** The spine's size (mm): its width from the sheets, its length the boards' height. */
export const spineSizeMm = (book: Pick<Book, 'pages' | 'cover' | 'format'>): { w: number; h: number } => ({
  w: spineWidthMm(sheetsOf(book), book.cover),
  h: book.format.trimMm.h + 2 * book.cover.overhangMm,
});

/** The text a spine of this length holds at `sizePt` (points), in characters. */
const capacity = (lengthMm: number, sizePt: number) => Math.floor(lengthMm / (GLYPH_EM * sizePt * MM_PER_PT));

/** The size (points) and the text: as wanted at the width's size, else the title alone (auto), else smaller, else
 *  cut. */
function fitText(wanted: string, titleOnly: string | null, lengthMm: number, widthPt: number) {
  const len = (s: string) => Array.from(s).length;
  for (const t of [wanted, titleOnly])
    if (t !== null && len(t) <= capacity(lengthMm, widthPt))
      return { text: t, sizePt: widthPt, reduced: false, truncated: false };
  const text = titleOnly ?? wanted;
  const size = lengthMm / (GLYPH_EM * MM_PER_PT * Math.max(1, len(text)));
  if (size >= SPINE_MIN_PT) return { text, sizePt: size, reduced: true, truncated: false };
  const keep = Math.max(1, capacity(lengthMm, SPINE_MIN_PT) - 1);
  const cut = `${Array.from(text).slice(0, keep).join('').trimEnd()}…`;
  return { text: cut, sizePt: SPINE_MIN_PT, reduced: true, truncated: true };
}

/** The spine of the book, its front cover's background `#rrggbbaa` (null: none, white paper). */
export function spineLayout(
  book: Pick<Book, 'pages' | 'cover' | 'format' | 'title' | 'author' | 'spine' | 'defaults'>,
  coverBackground: string | null,
): SpineLayout {
  const pages = interiorCount(book);
  const { w: widthMm, h: heightMm } = spineSizeMm(book);
  const spine = book.spine;
  const author = book.author.trim();
  const auto = spine.mode === 'auto';
  const wanted = spine.mode === 'custom' ? spine.text.trim() : author ? `${book.title} · ${author}` : book.title;
  const titleOnly = auto && author ? book.title : null;
  const widthPt = Math.min(SPINE_MAX_PT, (widthMm * SPINE_EM) / MM_PER_PT);
  const fit = wanted
    ? fitText(wanted, titleOnly, heightMm - 2 * SPINE_END_MM, widthPt)
    : { text: '', sizePt: widthPt, reduced: false, truncated: false };
  const chosen = spine.mode === 'custom' ? spine.color : null;
  const color = solidOf(chosen ?? coverBackground);
  return {
    widthMm,
    heightMm,
    label: `${frNumber(widthMm)} mm pour ${pages} pages`,
    wanted,
    ...fit,
    font: book.defaults.fontFamily,
    color,
    ink: inkOn(color),
    colorFrom: chosen ? 'chosen' : 'cover',
    thin: widthMm < MIN_SPINE_MM,
  };
}

/** The alert of a thin spine (null: none). */
export const spineAlert = (s: SpineLayout): string | null =>
  s.thin
    ? `Tranche de ${frNumber(s.widthMm)} mm : trop fine pour un titre bien lisible${s.truncated ? ', il est coupé' : ''}.`
    : null;
