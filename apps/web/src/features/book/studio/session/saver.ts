// The studio's writing (openspec add-book-app, book-app « Enregistrement et versions »; spec F-120, T-151): a change
// waits 1 s, then the pages that wait are written one at a time — their pictures first (each file once), their last
// 10 undo steps with them (within a budget of bytes), their fingerprint and print alerts —, then the skeleton, then the
// files of the pages taken out of it. The panel hidden or unloaded, a version, a restore or closing write at once. One
// writing at a time; a change during one is written by the next. A failure is said (« Échec — Réessayer »): the
// pages stay waiting, a click tries again.
import {
  drawingHash,
  printAlertCounts,
  printCheck,
  repairPage,
  type Book,
  type Page,
  type PageRef,
} from '@slopesque/book';
import { keepHistory, referencedBlobs, type BlobId, type DrawDocument, type Snapshot } from '@slopesque/draw';
import { onAway } from '../../../../lib/panel-shown';
import { asStorageError } from '../../storage';
import type { StudioCtx } from './pages';
import { stored, type PageSlot, type StudioStore } from './state';

export const SAVE_DELAY = 1000;
/** The undo steps kept with a page, and the bytes they may take with their pictures. */
export const KEPT_STEPS = 10;
export const KEPT_STEPS_BYTES = 16 * 1024 * 1024;

export interface Saver {
  /** Something changed: written in a second. */
  touch(): void;
  /** Written now (what waits); true when all of it was. */
  flush(): Promise<boolean>;
  /** A page's file to remove once the skeleton no longer names it. */
  drop(pageId: string): void;
  dispose(): void;
}

/** The page as written: its name and role the skeleton's, its references to layers repaired, its undo steps, its
 *  fingerprint, its date. */
async function written(slot: PageSlot, ref: PageRef, has: (b: BlobId) => boolean, now: string) {
  const page = repairPage({ ...slot.page, name: ref.name, role: ref.role });
  const past = slot.past.slice(-KEPT_STEPS);
  const kept = keepHistory(page.draw, past, { budget: KEPT_STEPS_BYTES, has });
  const contentHash = await drawingHash(page.draw);
  const out: Page = {
    ...page,
    history: kept.steps.length ? { steps: kept.steps.map(k => ({ ...k, level: [...k.level] })) } : null,
    contentHash,
    updatedAt: contentHash === slot.page.contentHash ? slot.page.updatedAt : now,
  };
  return { page: out, blobs: [...new Set([...referencedBlobs(page.draw), ...kept.blobs])] };
}

/** The skeleton's entry of a written page: its date, its alerts. */
function withRef(book: Book, page: Page): Book {
  const alerts = printAlertCounts(printCheck(page, book));
  return {
    ...book,
    pages: book.pages.map(r => (r.id === page.id ? { ...r, updatedAt: page.updatedAt, printAlerts: alerts } : r)),
  };
}

/** Each page that waits written (its entry in the skeleton updated), then the skeleton, then the files of pages gone. */
async function writeAll(c: StudioCtx, gone: Set<string>, o: Required<SaverOptions>) {
  const { s, store } = c;
  const have = stored(s);
  const id = s.getState().id;
  let wrote = s.getState().bookDirty;
  const thumbs = s.getState().thumbsDirty;
  for (const [pageId, slot] of s.getState().slots) {
    const ref = s.getState().book.pages.find(p => p.id === pageId);
    if (!slot.dirty || !ref) continue;
    const w = await written(slot, ref, b => have.has(b) || slot.blobs.has(b), o.now().toISOString());
    for (const b of w.blobs) {
      const blob = slot.blobs.get(b);
      if (have.has(b) || !blob) continue;
      await store.putAsset(id, blob);
      have.add(b);
    }
    await store.writePage(id, w.page);
    o.onWritten(w.page);
    wrote = true;
    const st = s.getState();
    const slots =
      st.slots.get(pageId) === slot ? new Map(st.slots).set(pageId, { ...slot, page: w.page, dirty: false }) : st.slots;
    st.set({ book: withRef(st.book, w.page), slots });
  }
  const edited = wrote || gone.size > 0;
  if (!edited && !thumbs) return;
  const base = s.getState().book;
  // thumbnails alone: the book not edited (its date, its page last edited, « modifié depuis » its publication kept)
  const skeleton: Book = edited
    ? { ...base, lastEditedPageId: s.getState().current, updatedAt: o.now().toISOString() }
    : base;
  await store.writeBook(id, skeleton);
  const after = s.getState();
  // a change of the skeleton while it was written: written by the next round
  if (after.book === base) after.set({ book: skeleton, bookDirty: false, thumbsDirty: false });
  else if (edited) after.set({ bookDirty: true });
  for (const pageId of [...gone]) {
    if (skeleton.pages.some(p => p.id === pageId)) continue;
    await store.removePage(id, pageId);
    gone.delete(pageId);
  }
}

/** What the player changed waits to be written. */
const waiting = (s: StudioStore) => {
  const st = s.getState();
  return st.bookDirty || [...st.slots.values()].some(x => x.dirty);
};
/** Thumbnails caught up wait, and nothing else: written without a word. */
const quietOnly = (s: StudioStore, gone: Set<string>) => s.getState().thumbsDirty && !waiting(s) && !gone.size;

export interface SaverOptions {
  delay?: number;
  now?: () => Date;
  /** A page just written (its thumbnail made again when its content changed). */
  onWritten?: (page: Page) => void;
}

export function createSaver(c: StudioCtx, given: SaverOptions = {}): Saver {
  const { s } = c;
  const o: Required<SaverOptions> = {
    delay: given.delay ?? SAVE_DELAY,
    now: given.now ?? (() => new Date()),
    onWritten: given.onWritten ?? (() => {}),
  };
  const gone = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let chain: Promise<boolean> = Promise.resolve(true);
  let closed = false;

  const run = (): Promise<boolean> => {
    if (timer) clearTimeout(timer);
    timer = null;
    chain = chain.then(async () => {
      if (!s.getState().writable || (!waiting(s) && !gone.size && !s.getState().thumbsDirty)) return true;
      const quiet = quietOnly(s, gone);
      if (!quiet) s.getState().set({ save: { kind: 'saving' } });
      try {
        await writeAll(c, gone, o);
        if (!closed && !quiet) s.getState().set({ save: waiting(s) ? { kind: 'saving' } : { kind: 'saved' } });
        if ((waiting(s) || s.getState().thumbsDirty) && !closed) schedule();
        return true;
      } catch (e) {
        // thumbnails alone: tried again with the next write, nothing said
        if (!quiet) s.getState().set({ save: { kind: 'failed', message: asStorageError(e).message } });
        return quiet;
      }
    });
    return chain;
  };
  const schedule = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => void run(), o.delay);
  };
  const touch = () => {
    if (!s.getState().writable) return;
    if (s.getState().save.kind !== 'failed') s.getState().set({ save: { kind: 'saving' } });
    schedule();
  };
  const offAway = onAway(() => void run());
  const unload = () => void run();
  addEventListener('pagehide', unload);
  return {
    touch,
    flush: run,
    drop: pageId => void gone.add(pageId),
    dispose: () => {
      closed = true;
      offAway();
      removeEventListener('pagehide', unload);
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

/** The editor's step on the page `id`: its document, its blobs, its undo steps; it waits to be written. */
export function pageEdited(
  s: StudioStore,
  id: string,
  draw: DrawDocument,
  blobs: ReadonlyMap<BlobId, Blob>,
  past: readonly Snapshot[],
) {
  const st = s.getState();
  const slot = st.slots.get(id);
  if (!slot) return;
  st.set({ slots: new Map(st.slots).set(id, { ...slot, page: { ...slot.page, draw }, blobs, past, dirty: true }) });
}

/** The page `id` changed outside the editor (its name, its background, its important layers): it waits too. */
export function pageChanged(s: StudioStore, id: string, change: (p: Page) => Page) {
  const st = s.getState();
  const slot = st.slots.get(id);
  if (!slot) return false;
  st.set({ slots: new Map(st.slots).set(id, { ...slot, page: change(slot.page), dirty: true }) });
  return true;
}
