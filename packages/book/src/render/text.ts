// The words of a book's pages, for assistive technology (spec F-161: the reader's hidden text, the manifest's `text`):
// each interior page's words (`drawingText`: its main text first), by its slot (1…2n), the pages without words left out.
import { drawingText } from '../draw-seam.js';
import { isCover } from '../geometry.js';
import type { Page } from '../schema/page.js';

export interface PageText {
  pageIndex: number;
  plain: string;
}

/** The words of `pages` (the book's, in order: the cover first), by the slot of each interior page. */
export function pagesText(pages: readonly Pick<Page, 'role' | 'draw' | 'mainText'>[]): PageText[] {
  const out: PageText[] = [];
  pages.forEach((p, i) => {
    if (isCover(p.role)) return;
    const plain = drawingText(p.draw, p.mainText);
    if (plain) out.push({ pageIndex: i, plain });
  });
  return out;
}
