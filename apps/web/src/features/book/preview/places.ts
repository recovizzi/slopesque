// Where a page of the book is in the 3D book and back (spec F-101, F-103): the spread a page opens on (the front cover
// closed, the back cover closed, an interior page's spread), and the page a spread gives back — the one under the
// pointer, else the right one (the left one at the end), the cover when the book is closed.
import type { Book } from '@slopesque/book';
import type { BookDims } from '@slopesque/book-reader';
import type { Reader } from './reader';

type Layout = Pick<Reader, 'positionOfPage' | 'spreadView'>;

/** The position the book opens on to show this page (none: the first spread). */
export function positionOf(r: Layout, book: Pick<Book, 'pages'>, d: BookDims, pageId: string | null): number {
  const slot = pageId === null ? -1 : book.pages.findIndex(p => p.id === pageId);
  if (slot < 0) return 1;
  if (slot === 0) return 0;
  if (slot === book.pages.length - 1) return d.leaves;
  return r.positionOfPage(d, slot) ?? 1;
}

/** The page a position shows on `side` (null: the right one, or the left one when there is none). */
export function pageAt(
  r: Layout,
  book: Pick<Book, 'pages'>,
  d: BookDims,
  position: number,
  side: 'left' | 'right' | null,
): string | null {
  const v = r.spreadView(d, position);
  if (v.closed === 'front') return book.pages[0]?.id ?? null;
  if (v.closed === 'back') return book.pages.at(-1)?.id ?? null;
  const slot = side === 'left' ? (v.left ?? v.right) : (v.right ?? v.left);
  return slot === null ? null : (book.pages[slot]?.id ?? null);
}
