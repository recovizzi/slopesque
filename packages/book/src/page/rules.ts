// The invariants of a page (spec: invariants 2 and 9) and their repair on load. The drawing's own invariants (references,
// layer ids, one pinned layer at the bottom) are the drawing model's; here, what the book asks of it.
import { hasAnimation, kindOf, pinnedBottom, richLayers, richTextOf } from '../draw-seam.js';
import { pageSurfacePx } from '../geometry.js';
import type { Book } from '../schema/book.js';
import type { Page } from '../schema/page.js';
import { keptKeys } from '../print-check/keys.js';

/** Layers a page's drawing may have. */
export const MAX_PAGE_LAYERS = 10;

/** The layer ids of the page's drawing. */
const layerIds = (page: Page): Set<string> => new Set(page.draw.layers.map(l => l.id));

/** What is wrong with the page in this book, one sentence each (empty: valid). */
export function pageIssues(page: Page, book: Book): string[] {
  const issues: string[] = [];
  const ref = book.pages.find(p => p.id === page.id);
  if (!ref) issues.push('id: not a page of the book');
  else if (ref.role !== page.role) issues.push(`role: ${page.role}, the book says ${ref.role}`);
  const { draw } = page;
  const size = pageSurfacePx(book.format, book, page.role);
  if (draw.canvas.width !== size.w || draw.canvas.height !== size.h)
    issues.push(`draw: ${draw.canvas.width} × ${draw.canvas.height} px, a ${page.role} page is ${size.w} × ${size.h}`);
  if (draw.layers.length > MAX_PAGE_LAYERS)
    issues.push(`draw: ${draw.layers.length} layers, at most ${MAX_PAGE_LAYERS}`);
  if (hasAnimation(draw)) issues.push('draw: no animation, no composition on a page');
  const pinned = draw.layers.flatMap((l, i) => (pinnedBottom(l) ? [i] : []));
  if (pinned.length > 1 || (pinned.length === 1 && pinned[0] !== 0))
    issues.push('draw: a pinned layer is the only one, at the bottom');
  for (const l of richLayers(draw)) if (!richTextOf(l)) issues.push(`draw: the text of ${l.id} is not a book's text`);
  const ids = layerIds(page);
  if (page.mainText !== null) {
    const layer = draw.layers.find(l => l.id === page.mainText);
    if (!layer || kindOf(layer) !== 'rich') issues.push('mainText: not a rich text layer of the page');
  }
  for (const id of page.important) if (!ids.has(id)) issues.push(`important: no layer ${id}`);
  if (new Set(page.important).size !== page.important.length) issues.push('important: duplicate ids');
  if (keptKeys(page.checked, ids).length !== page.checked.length) issues.push('checked: a key of no layer, or twice');
  return issues;
}

/** The page with its references to layers repaired: a `mainText` that is no rich layer goes, an `important` id with
 *  no layer, or twice, goes, and so does a key checked of no layer, or twice (print-check/keys.ts). */
export function repairPage(page: Page): Page {
  const main = page.mainText === null ? undefined : page.draw.layers.find(l => l.id === page.mainText);
  const ids = layerIds(page);
  return {
    ...page,
    mainText: main && kindOf(main) === 'rich' ? page.mainText : null,
    important: [...new Set(page.important)].filter(id => ids.has(id)),
    checked: keptKeys(page.checked, ids),
  };
}
