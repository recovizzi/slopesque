// The render pipeline of Ma Petite Histoire (openspec add-book-app design.md § 7, spec § 8): a book's pages, spine and
// endpapers as pictures for each target (`@slopesque/book` render/targets.ts: the 3D book's textures, the EPUB's, the
// PDF's, the printer's, the thumbnails), rendered off screen by the drawing's renderer one at a time, kept by their
// fingerprint in memory and in the book's `render-cache/`. The preview, the thumbnails, every export and the
// publication take their pictures here (an open book's `BookRenders`), never from an editor.
//   renders.ts   the pictures of one open book; the pages being edited rendered again (F-102)
//   queue.ts     the one queue: one render at a time, the most urgent first, the outdated dropped
//   memory.ts    the pictures last used, within a budget
//   raster.ts    a drawing to a picture (`createFabric()`, `still({ box, maxSide })`), released after each batch
//   fonts.ts     a book's imported fonts declared in the page before it is drawn
import type { RenderTarget } from '@slopesque/book';
import type { BookRenders } from './renders';

export { BookRenders, EDIT_DEBOUNCE_MS, ENDPAPER, screenTarget, SPINE, type RenderStore } from './renders';
export { Dropped, PRIORITY, RenderQueue, type Priority } from './queue';
export { MEMORY_BUDGET, MemoryRenders } from './memory';
export { fabricRasterizer, type Rasterizer } from './raster';
export { declareBookFonts } from './fonts';

/** Each page of the book for `target`, in the book's order (its cover first), one at a time: the next is rendered only
 *  once the previous one was taken (an export holds one page in memory). Stops between two pages when `signal` is
 *  aborted. */
export async function* bookPictures(
  renders: BookRenders,
  target: RenderTarget,
  signal?: AbortSignal,
): AsyncGenerator<{ index: number; pageId: string; blob: Blob }> {
  const pages = renders.book.pages;
  for (let index = 0; index < pages.length; index++) {
    if (signal?.aborted) return;
    const blob = await renders.picture(pages[index].id, target);
    if (blob) yield { index, pageId: pages[index].id, blob };
  }
}
