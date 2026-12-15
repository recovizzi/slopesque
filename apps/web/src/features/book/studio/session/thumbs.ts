// The pages' thumbnails (openspec add-book-app, book-app « Liste des pages », « Gros livres »; spec F-046, F-052): a
// page written with a new content gets a new thumbnail — the render target `thumb` (its finished page, a cover its
// board, 256 px, WebP: @slopesque/book render/targets.ts) drawn off screen by the studio's renderer, whose pictures are
// already decoded —, kept by the store for that content (`thumbHash`), shown at once by the page list, the home's card,
// the versions and the preview while a page's picture is made. One at a time; the page open waits a little more (it
// changes at each stroke). At the opening, the pages whose thumbnail does not show their content (the panel closed
// before it was made, a book made elsewhere, a page never written) are read one after the other in the background and
// caught up.
import { drawingHash, EMPTY_HASH, pageAssets, pageRenderSpec, placeOf, type Book, type Page } from '@slopesque/book';
import type { BlobId, DrawDocument } from '@slopesque/draw';
import type { EngineKit } from '../../../draw/editor';
import type { Session } from './structure';
import { indexOf } from './state';

/** How long the page open waits after a writing before its thumbnail is made. */
export const THUMB_DELAY = 1500;

/** What the thumbnail of the page at `index` shows, and its size and encoding. */
export const thumbSpec = (book: Book, index: number) =>
  pageRenderSpec(
    book.format,
    book.cover,
    placeOf(
      book.pages.map(p => p.role),
      index,
    ),
    'thumb',
  );

/** What a thumbnail is drawn from: a page and its pictures. */
interface Source {
  page: { draw: DrawDocument; contentHash: string };
  blobs: ReadonlyMap<BlobId, Blob>;
}

export interface Thumbs {
  /** The newest thumbnail of each page (the preview shows it while a page's picture is made). */
  readonly pictures: ReadonlyMap<string, Blob>;
  /** The page just written: its thumbnail made again when its content is not the one it shows. */
  written(page: Page): void;
  /** Every page whose thumbnail is missing or older than its content: its thumbnail made, one page at a time. */
  catchUp(): Promise<void>;
  dispose(): void;
}

export function createThumbs(
  x: Session,
  renderer: Pick<EngineKit['renderer'], 'still'>,
  o: { delay?: number; pictures?: ReadonlyMap<string, Blob> } = {},
): Thumbs {
  const delay = o.delay ?? THUMB_DELAY;
  const pictures = new Map(o.pictures);
  const wanted = new Map<string, string>(); // page → its content's fingerprint
  let running = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const idle: (() => void)[] = [];

  /** The waiters told once nothing is made nor wanted. */
  function settle() {
    if (!running && !wanted.size) for (const f of idle.splice(0)) f();
  }
  const whenIdle = () =>
    new Promise<void>(r => {
      idle.push(r);
      settle();
    });

  async function make(pageId: string, hash: string, source?: Source) {
    const st = x.s.getState();
    const at = indexOf(st.book, pageId);
    const from = source ?? st.slots.get(pageId);
    if (at < 0 || !from || st.book.pages[at].thumbHash === hash) return;
    const { maxSide, type, quality, box } = thumbSpec(st.book, at);
    const blob = await renderer.still(from.page.draw, from.blobs, { maxSide, type, quality, box, frame: null });
    if (closed) return;
    await x.store.putThumb(st.id, pageId, hash, blob);
    pictures.set(pageId, blob);
    const now = x.s.getState();
    const thumbs = new Map(now.thumbs);
    const old = thumbs.get(pageId);
    if (old) URL.revokeObjectURL(old);
    thumbs.set(pageId, URL.createObjectURL(blob));
    now.set({
      thumbs,
      book: { ...now.book, pages: now.book.pages.map(p => (p.id === pageId ? { ...p, thumbHash: hash } : p)) },
      // caught up (a source given): the book not edited by it
      ...(source ? { thumbsDirty: true } : { bookDirty: true }),
    });
    if (!source) x.saver.touch();
  }

  function next() {
    if (running || closed) return;
    const current = x.s.getState().current;
    const other = [...wanted.keys()].find(id => id !== current);
    if (other !== undefined) return void go(other);
    if (wanted.has(current) && !timer)
      timer = setTimeout(() => {
        timer = null;
        void go(current);
      }, delay);
  }

  async function go(id: string) {
    const hash = wanted.get(id);
    if (hash === undefined || running || closed) return;
    wanted.delete(id);
    running = true;
    try {
      await make(id, hash);
    } catch (e) {
      console.warn('A page’s thumbnail was not made', e);
    } finally {
      running = false;
      next();
      settle();
    }
  }

  /** The page `id` as it is kept: from memory when it is loaded, else read (null: it does not read back). */
  async function source(id: string): Promise<Source | null> {
    const st = x.s.getState();
    const slot = st.slots.get(id);
    if (slot) return slot;
    const r = await x.store.readPage(st.id, id);
    if (!r.ok) return null;
    const blobs = new Map<BlobId, Blob>();
    for (const b of pageAssets(r.page)) {
      const blob = await x.store.asset(st.id, b);
      if (blob) blobs.set(b, blob);
    }
    return { page: r.page, blobs };
  }

  async function catchUp() {
    for (const { id } of x.s.getState().book.pages) {
      await whenIdle();
      if (closed) return;
      const ref = x.s.getState().book.pages.find(p => p.id === id);
      const from = ref && (await source(id).catch(() => null));
      while (running && !closed) await whenIdle();
      if (closed) return;
      if (!ref || !from) continue;
      // a page never written has no fingerprint yet (a new book's, the sample's): its drawing's is computed
      const hash = from.page.contentHash === EMPTY_HASH ? await drawingHash(from.page.draw) : from.page.contentHash;
      if (closed) return;
      if (hash === ref.thumbHash) continue;
      running = true;
      try {
        await make(id, hash, from);
      } catch (e) {
        console.warn('A page’s thumbnail was not made', e);
      } finally {
        running = false;
        next();
        settle();
      }
      await new Promise(r => setTimeout(r)); // the events waiting (the player's) handled between two pages
    }
    // the thumbnails made written with the skeleton at once, quietly (the book not dated by them)
    if (!closed && x.s.getState().thumbsDirty) await x.saver.flush();
  }

  return {
    pictures,
    written: page => {
      if (closed) return;
      const ref = x.s.getState().book.pages.find(p => p.id === page.id);
      if (!ref || ref.thumbHash === page.contentHash) return;
      wanted.set(page.id, page.contentHash);
      if (timer && page.id === x.s.getState().current) {
        clearTimeout(timer);
        timer = null;
      }
      next();
    },
    catchUp,
    dispose: () => {
      closed = true;
      if (timer) clearTimeout(timer);
      for (const f of idle.splice(0)) f();
    },
  };
}
