// Test helpers of the standalone reader (excluded from the build): the page `bookPage` writes — its element, its
// manifest inline with every picture a `data:` URI — and the reader started on it, at an address.
import { fixtureManifest } from '@slopesque/book/fixtures';
import { BOOK_PAGE_IDS } from '@slopesque/book/page-ids';

const PIXEL = 'data:image/png;base64,iVBORw0KGgo=';
const TEX = { full: PIXEL, low: PIXEL, w: 64, h: 64 };

/** The reader started on a book of `sheets` sheets, opened at `hash`; the element it reads in. */
export async function openReader(sheets: number, hash: string): Promise<HTMLElement> {
  const pages = Array.from({ length: 2 * sheets + 2 }, () => TEX);
  const host = document.createElement('main');
  host.id = BOOK_PAGE_IDS.root;
  const manifest = document.createElement('script');
  manifest.type = 'application/json';
  manifest.id = BOOK_PAGE_IDS.manifest;
  manifest.textContent = JSON.stringify(fixtureManifest({ pages, spine: TEX, endpapers: [] }));
  document.body.replaceChildren(host, manifest);
  history.replaceState(null, '', hash);
  await import('./main.js');
  return host;
}

/** The pictures the 2D reader shows. */
export const flatPictures = (host: HTMLElement): string[] =>
  [...host.querySelectorAll<HTMLImageElement>('.mph-flat img')].map(i => i.getAttribute('src') ?? '');
