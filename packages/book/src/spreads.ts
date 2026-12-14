// The spreads of a book (spec F-052, F-065): what is seen open, two pages side by side. The front cover alone on the
// right; page 1 on the right, facing the front endpaper; then 2 | 3, 4 | 5…; the last interior page (even) on the
// left, facing the back endpaper; the back cover alone on the left. A spread names its pages by their index in
// `book.pages`, which is also a page's number (the front cover 0, the interior pages 1…n, the back cover n + 1).
import type { PageRef } from './schema/page.js';

/** A spread: the page on the left and the one on the right (an index in the book's pages, or null: an endpaper). */
export interface Spread {
  left: number | null;
  right: number | null;
}

/** The book's spreads, in order: C1 alone on the right, 1 alone on the right (facing the front endpaper), 2 | 3, …,
 *  the last interior page alone on the left (facing the back endpaper), C4 alone on the left. */
export function spreadsOf(pages: readonly PageRef[]): Spread[] {
  const n = pages.length;
  if (n === 0) return [];
  const out: Spread[] = [{ left: null, right: 0 }];
  const last = n - 1;
  if (last === 0) return out;
  out.push({ left: null, right: 1 < last ? 1 : null });
  for (let i = 2; i < last; i += 2) out.push({ left: i, right: i + 1 < last ? i + 1 : null });
  out.push({ left: last, right: null });
  return out.filter(s => s.left !== null || s.right !== null);
}

/** The spread holding the page at `index`. */
export function spreadOf(pages: readonly PageRef[], index: number): number {
  return spreadsOf(pages).findIndex(s => s.left === index || s.right === index);
}

/** The pages of the spread holding `index` (one or two), in their order. */
export function spreadPages(pages: readonly PageRef[], index: number): number[] {
  const s = spreadsOf(pages)[spreadOf(pages, index)];
  return s ? [s.left, s.right].filter((i): i is number => i !== null) : [];
}

/** How a page is named in the list and the bar: « C1 », « C4 », or its number. */
export function pageLabel(pages: readonly PageRef[], index: number): string {
  if (index === 0) return 'C1';
  if (index === pages.length - 1) return 'C4';
  return String(index);
}
