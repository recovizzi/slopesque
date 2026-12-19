// A book open (openspec add-book-app, book-app « Atelier »): its session alone (`createSession`: its state — state.ts —,
// its memories, its writing — saver.ts —; what « Terminer » works on), or with what the studio adds (`openSession`):
// its thumbnails (thumbs.ts), the kit the page's editor draws with — one for the successive pages, its pictures decoded
// once, its renderer making the thumbnails off screen —, the editor's handle while a page is open. Once the open page
// and its neighbours are read, the thumbnails behind their content are caught up (a writable book). Closing writes what
// waits, then lets the thumbnails, the kit and the addresses go.
import type { Book, Page } from '@slopesque/book';
import type { DrawEditorHandle, EngineKit } from '../../draw/editor';
import type { BookStore } from '../storage';
import { loadPage, preload } from './pages';
import { createSaver } from './saver';
import { createStudio, releaseThumbs, studioCtx } from './state';
import { createThumbs, type Thumbs } from './thumbs';
import type { Session } from './types';

export interface Live extends Session {
  kit: EngineKit;
  thumbs: Thumbs;
  /** The page's editor and the page it edits (null: none mounted): the handle the editor fills, its page. */
  editor: { current: DrawEditorHandle | null; page: string | null };
  /** The editor mounted on the page `id` (its handle in `editor`, and in the state for the views), or gone from it. */
  attach(id: string): void;
  detach(id: string): void;
  /** What waits written, then everything let go. */
  close(): Promise<void>;
}

export interface SessionAt {
  store: BookStore;
  book: Book;
  writable: boolean;
  thumbs: ReadonlyMap<string, Blob>;
  /** The saver's delay (tests: none; default `SAVE_DELAY`). */
  delay?: number;
}

/** The session of a book opened from `store`: its state, its memories, its writing (`onWritten`: a page written). */
export function createSession(o: SessionAt & { onWritten?: (page: Page) => void }): Session {
  const s = createStudio({ store: o.store, book: o.book, writable: o.writable, thumbs: o.thumbs });
  const c = studioCtx(s, o.store);
  const saver = createSaver(c, {
    ...(o.delay !== undefined && { delay: o.delay }),
    ...(o.onWritten && { onWritten: o.onWritten }),
  });
  return { ...c, saver };
}

export function openSession(o: SessionAt & { kit: EngineKit }): Live {
  let thumbs: Thumbs | null = null;
  const x = createSession({ ...o, onWritten: p => thumbs?.written(p) });
  const { s, saver } = x;
  thumbs = createThumbs(x, o.kit.renderer, { pictures: o.thumbs });
  const live: Live = {
    ...x,
    kit: o.kit,
    thumbs,
    editor: { current: null, page: null },
    attach: id => {
      live.editor.page = id;
      s.getState().set({ editorPage: id, editor: live.editor.current });
    },
    detach: id => {
      if (live.editor.page !== id) return;
      live.editor.page = null;
      s.getState().set({ editorPage: null, editor: null });
    },
    close: async () => {
      await saver.flush();
      saver.dispose();
      thumbs?.dispose();
      releaseThumbs(s);
      o.kit.renderer.dispose();
    },
  };
  // the page open first, its spread and its neighbours next
  void loadPage(x, s.getState().current)
    .then(() => preload(x))
    .then(() => (o.writable ? thumbs?.catchUp() : undefined))
    .finally(() => s.getState().set({ thumbsBusy: false }));
  return live;
}
