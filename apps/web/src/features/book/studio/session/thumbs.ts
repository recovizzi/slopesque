// The pages' thumbnails (openspec add-book-app, book-app « Liste des pages », « Gros livres »; spec F-046, F-052): a
// page written with a new content gets a new thumbnail — its finished page (a cover: its board) drawn off screen by
// the studio's renderer, 256 px at most, WebP —, kept by the store for that content (`thumbHash`), shown at once by
// the page list. One at a time; the page open waits a little more (it changes at each stroke).
import { trimBoxPx, type Page } from '@slopesque/book';
import type { EngineKit } from '../../../draw/editor';
import type { Session } from './structure';
import { indexOf } from './state';

export const THUMB_SIDE = 256;
export const THUMB_QUALITY = 0.8;
/** How long the page open waits after a writing before its thumbnail is made. */
export const THUMB_DELAY = 1500;

export interface Thumbs {
  /** The page just written: its thumbnail made again when its content is not the one it shows. */
  written(page: Page): void;
  dispose(): void;
}

export function createThumbs(
  x: Session,
  renderer: Pick<EngineKit['renderer'], 'still'>,
  o: { delay?: number } = {},
): Thumbs {
  const delay = o.delay ?? THUMB_DELAY;
  const wanted = new Map<string, string>(); // page → its content's fingerprint
  let running = false;
  let closed = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  async function make(pageId: string, hash: string) {
    const st = x.s.getState();
    const at = indexOf(st.book, pageId);
    const slot = st.slots.get(pageId);
    if (at < 0 || !slot || st.book.pages[at].thumbHash === hash) return;
    const blob = await renderer.still(slot.page.draw, slot.blobs, {
      maxSide: THUMB_SIDE,
      type: 'image/webp',
      quality: THUMB_QUALITY,
      frame: null,
      box: trimBoxPx(st.book, at),
    });
    if (closed) return;
    await x.store.putThumb(st.id, pageId, hash, blob);
    const now = x.s.getState();
    const thumbs = new Map(now.thumbs);
    const old = thumbs.get(pageId);
    if (old) URL.revokeObjectURL(old);
    thumbs.set(pageId, URL.createObjectURL(blob));
    now.set({
      thumbs,
      book: { ...now.book, pages: now.book.pages.map(p => (p.id === pageId ? { ...p, thumbHash: hash } : p)) },
      bookDirty: true,
    });
    x.saver.touch();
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
    }
  }

  return {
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
    dispose: () => {
      closed = true;
      if (timer) clearTimeout(timer);
    },
  };
}
