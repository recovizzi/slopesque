// The text of what is shown, for assistive technology (spec « Accessibilité du lecteur »): the pages of the spread, in
// order, for a hidden block the host fills by `textContent` at each spread.
import { spreadView, type BookDims } from './layout.js';
import type { EngineBook } from './source.js';

export function spreadText(
  book: Pick<EngineBook, 'text' | 'title' | 'author'>,
  d: BookDims,
  position: number,
): string[] {
  const v = spreadView(d, position);
  if (v.closed === 'front') return [book.author ? `${book.title} — ${book.author}` : book.title];
  if (v.closed === 'back') return [];
  const pages = [v.left, v.right].filter((p): p is number => p !== null);
  return pages.map(p => book.text.find(t => t.pageIndex === p)?.plain ?? '').filter(t => t.length > 0);
}
