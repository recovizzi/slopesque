// The pages of an open book in memory (openspec add-book-app, book-app « Gros livres »; spec F-046…F-048, T-155): the
// skeleton and the thumbnails come with the book; a page's content is read when it is shown (its blobs, its kept undo
// steps given back), its spread's other page next, then the neighbouring spreads (±2) one at a time in the
// background. Pages far from the open one (> 4 spreads), written, and not among the last visited are let go; their
// thumbnails stay. The undo steps of the last 10 pages visited stay in memory, within a budget of bytes.
import { pageAssets, spreadOf, spreadsOf, type Book } from '@slopesque/book';
import { restoreHistory, type BlobId, type Snapshot } from '@slopesque/draw';
import type { DrawEditorHandle } from '../../draw/editor';
import { indexOf } from './state';
import type { PageSlot, StudioCtx, StudioState, StudioStore } from './types';

/** Spreads around the open one read in the background; farther than `KEEP_SPREADS`, a page is let go. */
export const PRELOAD_SPREADS = 2;
export const KEEP_SPREADS = 4;
/** The pages whose undo steps stay in memory, and the bytes of pictures their steps may hold together. */
export const KEEP_PASTS = 10;
export const PASTS_BYTES = 120 * 1024 * 1024;

/** The page's content (read once at a time; null: it does not read back, said in `broken`). */
export function loadPage(c: StudioCtx, id: string): Promise<PageSlot | null> {
  const { s, store, reading } = c;
  const known = s.getState().slots.get(id);
  if (known) return Promise.resolve(known);
  const running = reading.get(id);
  if (running) return running;
  s.getState().set({ loading: new Set([...s.getState().loading, id]) });
  const job = (async (): Promise<PageSlot | null> => {
    const st = s.getState();
    try {
      const r = await store.readPage(st.id, id);
      if (!r.ok) throw new Error(r.issues.join(' ; '));
      const { page } = r;
      const steps = page.history?.steps ?? [];
      const blobs = new Map<BlobId, Blob>();
      for (const b of pageAssets(page)) {
        const blob = await store.asset(st.id, b);
        if (!blob) continue;
        blobs.set(b, blob);
        c.stored.add(b);
      }
      const past: Snapshot[] = restoreHistory(page.draw, steps);
      const slot: PageSlot = { page, blobs, past, dirty: false };
      const now = s.getState();
      if (!now.book.pages.some(p => p.id === id)) return null;
      now.set({ slots: new Map(now.slots).set(id, now.slots.get(id) ?? slot) });
      return s.getState().slots.get(id) ?? slot;
    } catch (e) {
      const now = s.getState();
      now.set({ broken: new Map(now.broken).set(id, e instanceof Error ? e.message : String(e)) });
      return null;
    } finally {
      reading.delete(id);
      const now = s.getState();
      const loading = new Set(now.loading);
      loading.delete(id);
      now.set({ loading });
    }
  })();
  reading.set(id, job);
  return job;
}

/** The ids of the pages of the spreads within `k` of the one holding `index`. */
export function around(book: Book, index: number, k: number): string[] {
  const spreads = spreadsOf(book.pages);
  const at = spreadOf(book.pages, index);
  const out: string[] = [];
  for (let d = 0; d <= k; d++)
    for (const i of d === 0 ? [at] : [at - d, at + d]) {
      const sp = spreads[i];
      if (!sp) continue;
      for (const p of [sp.left, sp.right]) if (p !== null) out.push(book.pages[p].id);
    }
  return out;
}

/** The bytes of pictures undo steps hold that the page itself no longer shows. */
function pastBytes(slot: PageSlot): number {
  const now = new Set(Object.keys(slot.page.draw.assets));
  const seen = new Set<string>();
  let n = 0;
  for (const snap of slot.past)
    for (const [id, a] of Object.entries(snap.doc.assets))
      if (!now.has(id) && !seen.has(id)) {
        seen.add(id);
        n += a.bytes;
      }
  return n;
}

/** Pages far from the open one let go (written ones only); undo steps kept for the last pages visited, in budget. */
export function trim(s: StudioStore) {
  const st = s.getState();
  const index = indexOf(st.book, st.current);
  const near = new Set(around(st.book, Math.max(0, index), KEEP_SPREADS));
  const keptPast = new Set(st.visited.slice(0, KEEP_PASTS));
  let budget = PASTS_BYTES;
  const slots = new Map<string, PageSlot>();
  for (const id of st.visited) {
    const slot = st.slots.get(id);
    if (!slot || !keptPast.has(id)) continue;
    budget -= pastBytes(slot);
    if (budget < 0 && id !== st.current) keptPast.delete(id);
  }
  let changed = false;
  for (const [id, slot] of st.slots) {
    const keep = slot.dirty || id === st.current || near.has(id) || keptPast.has(id);
    if (!keep) {
      changed = true;
      continue;
    }
    if (!keptPast.has(id) && slot.past.length && !slot.dirty && id !== st.current) {
      slots.set(id, { ...slot, past: [] });
      changed = true;
    } else slots.set(id, slot);
  }
  if (changed) st.set({ slots });
}

/** The neighbours of the open page read one after the other, its spread first; stops when the page changes. */
export async function preload(c: StudioCtx) {
  const { s } = c;
  const start = s.getState().current;
  const book = s.getState().book;
  for (const id of around(book, indexOf(book, start), PRELOAD_SPREADS)) {
    if (s.getState().current !== start) return;
    await loadPage(c, id);
  }
}

/** The page `id` opened: the last visited first, far pages let go, its neighbours read next. */
export function goTo(c: StudioCtx, id: string) {
  const st = c.s.getState();
  if (st.current === id || !st.book.pages.some(p => p.id === id)) return;
  st.set({ current: id, visited: [id, ...st.visited.filter(v => v !== id)].slice(0, 50), selection: [] });
  trim(c.s);
  void loadPage(c, id).then(() => preload(c));
}

/** The page's elements `ids` chosen in its editor once it is open there (now, or when it mounts). */
export const chooseOnPage = (c: StudioCtx, pageId: string, ids: string[]) => onEditor(c, pageId, ed => ed.select(ids));

/** The editor of the page `pageId`, if it is mounted. */
const editorOn = (st: StudioState, pageId: string) => (st.editorPage === pageId ? st.editor : null);

/** Whether an editor can still mount on the page: it is the open one, the book is written here, the page reads. */
const editorMayCome = (st: StudioState, pageId: string) =>
  st.current === pageId && st.writable && !st.broken.has(pageId);

/** `f` given the page's editor once, when it is open there: now, or the frame after it mounts however long the page
 *  takes to read; given up, its watch let go, as soon as no editor can come (editorMayCome: another page opened, the
 *  page not read, the book read only). */
export function onEditor(c: StudioCtx, pageId: string, f: (editor: DrawEditorHandle) => void) {
  const st = c.s.getState();
  const now = editorOn(st, pageId);
  if (now) return f(now);
  if (!editorMayCome(st, pageId)) return;
  let done = false;
  let queued = false;
  const stop = () => {
    done = true;
    off();
  };
  const off = c.s.subscribe(next => {
    if (done) return;
    if (!editorMayCome(next, pageId)) return stop();
    if (!editorOn(next, pageId) || queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      const ed = done ? null : editorOn(c.s.getState(), pageId);
      if (!ed) return;
      stop();
      f(ed);
    });
  });
}

/** The page before or after the open one (PageUp, PageDown, « ‹ 3 / 14 › »). */
export function step(c: StudioCtx, d: -1 | 1) {
  const { book, current } = c.s.getState();
  const next = book.pages[indexOf(book, current) + d];
  if (next) goTo(c, next.id);
}
