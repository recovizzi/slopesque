// The words of a book's pages, for assistive technology (spec F-161: the reader's hidden text, the manifest's `text`):
// each interior page's text and rich layers, by its slot (1…2n), the pages without words left out.
import { drawingText } from '../draw-seam.js';
import type { Page } from '../schema/page.js';

export interface PageText {
  pageIndex: number;
  plain: string;
}

/** The words of `pages` (the book's, in order: the cover first), by the slot of each interior page. */
export function pagesText(pages: readonly Pick<Page, 'role' | 'draw'>[]): PageText[] {
  const out: PageText[] = [];
  pages.forEach((p, i) => {
    if (p.role === 'cover-front' || p.role === 'cover-back') return;
    const plain = drawingText(p.draw).join('\n');
    if (plain) out.push({ pageIndex: i, plain });
  });
  return out;
}
