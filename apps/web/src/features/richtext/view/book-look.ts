// A book's text as it is drawn (openspec: add-book-app, F-072, F-077, T-157): the book's defaults (its font, size in
// points, colour, line spacing), the size of a point in the page's pixels, and the fitting's scale — set as CSS custom
// properties on the document (`.rt-book`), which its sheet (book-text.css) and each run's size (`sizeCss`) read. The box in
// which it is written (DocBox) and its picture (BookDocView) draw it the same way. Pure but for the CSS it writes.
import { BOOK_HEADING_SCALE, type FontRef } from '@slopesque/shared';
import { cssVars } from '../../../design';
import { familyOf } from '../fonts';

export interface BookLook {
  /** The text's font, size (points), colour (`#rrggbb`) and line spacing (a factor of the size) by default. */
  font: FontRef;
  size: number;
  color: string;
  leading: number;
  /** A point in the box's pixels (a book's page: 300 px per inch, so 300 / 72). */
  ptPx: number;
}

/** A run's size in points, drawn: the book's point times the fitting's scale. */
export const sizeCss = (pt: number) => `calc(var(--book-pt) * ${pt} * var(--book-scale, 1))`;

/** The size a line (a paragraph; a heading, its `level`) takes when each of its runs says its own and the smallest is
 *  under the line's own: that one, so that its line box and its spacing are its text's, not the document's size's
 *  (« Accepter la taille réduite » makes every size explicit); null — the line keeps its own — when it has no run,
 *  one says none, or they are not smaller. */
export function lineSizeCss(sizes: readonly (number | null)[], level: 1 | 2 | null = null): string | null {
  if (!sizes.length || sizes.some(s => s === null)) return null;
  const own = level ? `calc(var(--book-h${level}) * 1em)` : '1em';
  return `min(${own}, ${sizeCss(Math.min(...(sizes as number[])))})`;
}

/** The box's custom properties for this look (the fitting's scale is the document's own: `--book-scale`). */
export const lookVars = (look: BookLook) => ({
  'book-pt': `${look.ptPx}px`,
  'book-size': String(look.size),
  'book-font': familyOf(look.font),
  'book-color': look.color,
  'book-leading': String(look.leading),
  'book-h1': String(BOOK_HEADING_SCALE[1]),
  'book-h2': String(BOOK_HEADING_SCALE[2]),
});

/** The box a book's text is drawn in: its size in px, the text's place in it (a flex column). */
export interface BoxGeometry {
  w: number;
  h: number;
  valign: BoxAlign;
}

/** The box's style: its size and the look's properties. */
export const boxStyle = (box: BoxGeometry, look: BookLook, more: Record<string, string | number | null> = {}) =>
  cssVars({ 'rt-box-w': `${box.w}px`, 'rt-box-h': `${box.h}px`, ...lookVars(look), ...more });

/** The vertical alignment of the text in its box. */
export type BoxAlign = 'top' | 'center' | 'bottom';
