// The book's structure in the studio (openspec add-book-app, book-app « Structure du livre », « Liste des pages »;
// spec F-053, F-065, F-066): a page inserted (blank or « Page texte »), copied, removed, moved, a blank page drawn on;
// each change one step of the structure's own history, in memory — a step keeps the page list to go back to and the
// content of the pages it brings back (a page removed comes back with its drawing). The model decides
// (`@slopesque/book` structure.ts); here, the pages read first, the session changed, the writing asked.
import {
  copyBackground,
  dropPageCue,
  duplicatePage,
  insertBlank,
  movePage,
  promoteFiller,
  removePage,
  repairSound,
  spreadPages,
  withMainText,
  type Book,
  type Page,
  type StructureChange,
} from '@slopesque/book';
import { loadPage, type StudioCtx } from './pages';
import type { Saver } from './saver';
import { indexOf, type PageSlot, type StructureStep } from './state';

/** The steps of the structure kept. */
export const STRUCTURE_STEPS = 50;

/** The session and its writing: what the actions need. */
export interface Session extends StudioCtx {
  saver: Saver;
}

const fresh = (page: Page, blobs: PageSlot['blobs'] = new Map()): PageSlot => ({ page, blobs, past: [], dirty: true });

/** Each page read (null: one does not read back). */
async function slotsOf(x: Session, ids: readonly string[]): Promise<PageSlot[] | null> {
  const out: PageSlot[] = [];
  for (const id of ids) {
    const slot = await loadPage(x, id);
    if (!slot) return null;
    out.push(slot);
  }
  return out;
}

/** The page open after a change: the one asked, the one open if still there, else the one now at its place. */
function openAfter(before: Book, after: Book, current: string, open?: string): string {
  if (open && after.pages.some(p => p.id === open)) return open;
  if (after.pages.some(p => p.id === current)) return current;
  const at = Math.min(Math.max(0, indexOf(before, current)), after.pages.length - 1);
  return after.pages[at].id;
}

/** The book without the sounds' cues of the pages taken away. */
const withoutCues = (book: Book, removed: readonly string[]): Book =>
  removed.length ? { ...book, sound: removed.reduce(dropPageCue, book.sound) } : book;

/** The session goes to `book`: the pages it brings (`added`) in, those it takes away out, a step to undo it. */
function commit(x: Session, book: Book, added: readonly PageSlot[], back: readonly PageSlot[], open?: string) {
  const st = x.s.getState();
  const ids = new Set(book.pages.map(p => p.id));
  const removed = st.book.pages.filter(p => !ids.has(p.id)).map(p => p.id);
  const slots = new Map(st.slots);
  for (const id of removed) slots.delete(id);
  for (const a of added) slots.set(a.page.id, a);
  const step: StructureStep = { pages: st.book.pages, slots: back, cues: st.book.sound.cues, current: st.current };
  const current = openAfter(st.book, book, st.current, open);
  st.set({
    book: withoutCues(book, removed),
    slots,
    bookDirty: true,
    undo: [...st.undo, step].slice(-STRUCTURE_STEPS),
    redo: [],
    current,
    visited: [current, ...st.visited.filter(v => v !== current && ids.has(v))],
    ...(current !== st.current && { selection: [] }),
  });
  for (const id of removed) x.saver.drop(id);
  x.saver.touch();
}

/** A change of the model made, the pages it takes away read first (to undo it); false when one does not read. */
async function change(x: Session, make: (book: Book) => StructureChange | null, open?: (c: StructureChange) => string) {
  for (let tries = 0; tries < 2; tries++) {
    const book = x.s.getState().book;
    const c = make(book);
    if (!c || c.book === book) return false;
    const back = await slotsOf(x, c.removed);
    if (!back) return false;
    if (x.s.getState().book !== book) continue; // changed meanwhile: made again
    commit(
      x,
      c.book,
      c.added.map(p => fresh(p)),
      back,
      open?.(c),
    );
    return true;
  }
  return false;
}

/** A new page at `at`: blank, or a « Page texte » opened straight into its text. */
export function insert(x: Session, at: number, kind: 'blank' | 'text') {
  return change(
    x,
    book => {
      const c = insertBlank(book, at);
      if (kind === 'blank') return c;
      const [page, ...rest] = c.added;
      const number = c.book.pages.findIndex(p => p.id === page.id);
      return { ...c, added: [withMainText(page, book.format, number), ...rest] };
    },
    c => {
      if (kind === 'text') x.s.getState().set({ writeOnOpen: c.added[0].id });
      return c.added[0].id;
    },
  );
}

/** A copy of the page `id` right after it (its drawing and its pictures; not its undo steps). */
export async function duplicate(x: Session, id: string) {
  const slot = await loadPage(x, id);
  if (!slot) return false;
  return change(
    x,
    book => {
      const c = duplicatePage(book, indexOf(book, id), { ...slot.page, history: null });
      if (!c.added.length) return null;
      return c;
    },
    c => c.added[0].id,
  ).then(ok => {
    // the copy draws with the same pictures
    const st = x.s.getState();
    const copy = st.book.pages[indexOf(st.book, id) + 1];
    const made = copy && st.slots.get(copy.id);
    if (ok && made) st.set({ slots: new Map(st.slots).set(copy.id, { ...made, blobs: slot.blobs }) });
    return ok;
  });
}

/** The page `id` taken out (a cover stays). */
export const remove = (x: Session, id: string) => change(x, book => removePage(book, indexOf(book, id)));

/** The page at `from` moved to `to`. */
export function move(x: Session, from: number, to: number) {
  const book = x.s.getState().book;
  const next = movePage(book, from, to);
  if (next === book) return false;
  commit(x, next, [], []);
  return true;
}

/** Back (or forward again) one step of the structure. */
async function swap(x: Session, from: 'undo' | 'redo') {
  const st = x.s.getState();
  const step = st[from].at(-1);
  if (!step) return false;
  const ids = new Set(step.pages.map(p => p.id));
  const back = await slotsOf(
    x,
    st.book.pages.filter(p => !ids.has(p.id)).map(p => p.id),
  );
  const now = x.s.getState();
  if (!back || now.book !== st.book || now[from] !== st[from]) return false;
  // the cues as they were, less those of a sound deleted since
  const sound = repairSound({ ...now.book.sound, cues: step.cues }, ids);
  const book: Book = { ...now.book, pages: [...step.pages], sound };
  const other: StructureStep = {
    pages: now.book.pages,
    slots: back,
    cues: now.book.sound.cues,
    current: now.current,
  };
  const removed = now.book.pages.filter(p => !ids.has(p.id)).map(p => p.id);
  const slots = new Map(now.slots);
  for (const id of removed) slots.delete(id);
  for (const s of step.slots) slots.set(s.page.id, { ...s, dirty: true });
  const current = openAfter(now.book, book, now.current, step.current);
  now.set({
    book,
    slots,
    bookDirty: true,
    current,
    [from]: now[from].slice(0, -1),
    [from === 'undo' ? 'redo' : 'undo']: [...now[from === 'undo' ? 'redo' : 'undo'], other],
  });
  for (const id of removed) x.saver.drop(id);
  x.saver.touch();
  return true;
}
export const undoStructure = (x: Session) => swap(x, 'undo');
export const redoStructure = (x: Session) => swap(x, 'redo');

/** A blank page drawn on: a page like the others (the interior stays even: it was counted). */
export function promote(x: Session, id: string) {
  const st = x.s.getState();
  const book = promoteFiller(st.book, id);
  if (book !== st.book) st.set({ book, bookDirty: true });
}

/** The page `id` renamed (its file follows when written). */
export function rename(x: Session, id: string, name: string) {
  const st = x.s.getState();
  const n = name.trim().slice(0, 120);
  if (!n) return;
  const slot = st.slots.get(id);
  st.set({
    book: { ...st.book, pages: st.book.pages.map(p => (p.id === id ? { ...p, name: n } : p)) },
    bookDirty: true,
    ...(slot && { slots: new Map(st.slots).set(id, { ...slot, page: { ...slot.page, name: n }, dirty: true }) }),
  });
  x.saver.touch();
}

/** The background of the page `id` (its colour, its picture pinned at the bottom) given to the other page of its
 *  spread or to every page of the same size; the number of pages changed. The page open takes it by being mounted
 *  again. */
export async function applyBackground(x: Session, id: string, to: 'spread' | 'book') {
  const from = await loadPage(x, id);
  if (!from) return 0;
  const book = x.s.getState().book;
  const at = indexOf(book, id);
  const targets = (to === 'spread' ? spreadPages(book.pages, at).map(i => book.pages[i]) : book.pages)
    .map(p => p.id)
    .filter(p => p !== id);
  let changed = 0;
  for (const target of targets) {
    const slot = await loadPage(x, target);
    if (!slot) continue;
    const page = copyBackground(from.page, slot.page);
    if (page === slot.page) continue;
    const st = x.s.getState();
    const blobs = new Map([...slot.blobs, ...from.blobs]);
    st.set({
      slots: new Map(st.slots).set(target, { ...slot, page, blobs, dirty: true }),
      ...(target === st.current && { generation: st.generation + 1 }),
    });
    changed++;
  }
  if (changed) x.saver.touch();
  return changed;
}

/** The skeleton's own fields changed (its title, author, defaults, spine, endpapers…). */
export function setBook(x: Session, patch: Partial<Omit<Book, 'pages' | 'id'>>) {
  const st = x.s.getState();
  st.set({ book: { ...st.book, ...patch }, bookDirty: true });
  x.saver.touch();
}
