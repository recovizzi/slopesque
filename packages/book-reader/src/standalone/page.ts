// What the reader reads of the page `bookPage` wrote (its contract: `BOOK_PAGE_IDS` of @slopesque/book): the element
// it opens the book in, and where its manifest is — inline (`<script type="application/json">`), else at the address
// the meta gives, else `manifest.json` beside the page.
import { BOOK_PAGE_IDS } from '@slopesque/book/page-ids';

/** The element the book opens in (the page's body when it has none). */
export const readerHost = (doc: Document): HTMLElement => doc.getElementById(BOOK_PAGE_IDS.root) ?? doc.body;

/** The manifest written in the page (null: none), else its address. */
export function manifestSource(doc: Document): { inline: string } | { url: URL } {
  const inline = doc.getElementById(BOOK_PAGE_IDS.manifest);
  if (inline instanceof HTMLScriptElement && inline.textContent) return { inline: inline.textContent };
  const meta = doc.querySelector(`meta[name="${BOOK_PAGE_IDS.manifest}"]`)?.getAttribute('content');
  return { url: new URL(meta || 'manifest.json', doc.baseURI) };
}
