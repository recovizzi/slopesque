// The studio's session of an open book (openspec add-book-app, book-app « Atelier », « Gros livres », « Enregistrement
// et versions »): one store per opening. The skeleton (`book`), the pages loaded — their content, the blobs their
// drawing and its undo steps name, those steps (the editor's past, kept for the last pages visited), whether they
// wait to be written —, the thumbnails, the page open, the structure's own history (the sounds' changes in it too),
// the saving state and what the studio shows (the properties' drawer and its tab, the pages' grid, the print marks).
// The work is in the sibling files: pages.ts (loading, unloading), saver.ts (writing), structure.ts (pages added, moved,
// removed; the history), checks.ts (the print alerts marked « Contrôlé »), thumbs.ts.
import type { Binding, Book, Page, PageRef, SoundPlan } from '@slopesque/book';
import type { BlobId, Id, Snapshot } from '@slopesque/draw';
import { createContext, useContext } from 'react';
import { createStore, useStore, type StoreApi } from 'zustand';
import type { PrintFilter } from '../../print-check/PrintCheckSection';
import type { BookStore } from '../../storage';
import type { SoundImport } from '../sounds/import';

/** A page in memory: its content, the blobs its drawing and its kept steps name, the editor's undo steps (older
 *  first: given back when it is opened again), and whether it waits to be written. */
export interface PageSlot {
  page: Page;
  blobs: ReadonlyMap<BlobId, Blob>;
  past: readonly Snapshot[];
  dirty: boolean;
}

export type SaveState = { kind: 'saved' } | { kind: 'saving' } | { kind: 'failed'; message: string };

/** A step of the structure's history (pages added, removed, moved; a change of the sounds — openspec add-book-app,
 *  « Poser les sons sur les pages »; the binding): the page list, the sounds' plan and the binding to go back to, and
 *  the pages it brings back (their content, their editor's past: the pages it had taken away, or pages still in the
 *  book it had changed — the covers laid on another binding's surface). A sound deleted comes back whole: its entry
 *  names its file, which stays in the book's files until the book is opened again (the sweep of files nothing uses
 *  runs only then, and the history lives only while the book is open). */
export interface StructureStep {
  pages: readonly PageRef[];
  slots: readonly PageSlot[];
  /** The sounds' plan to go back to (its cues too: a page removed takes its own away). */
  sound: SoundPlan;
  binding: Binding;
  /** The page open before the step, open again when it is undone; null: the page open stays (a change of the
   *  sounds, of the binding). */
  current: string | null;
  /** The changes of one setting in a row (a slider moved) make one step: its key, and when it last changed (ms). */
  merge: { key: string; at: number } | null;
  /** A print alert marked « Contrôlé » or not (checks.ts): the keys checked to go back to, of the page `page` (null:
   *  the book's own lines); null: the step changed no mark. */
  checks: { page: string | null; keys: readonly string[] } | null;
}

export type PropsTab = 'page' | 'book' | 'sounds' | 'print';

export interface StudioState {
  id: string;
  book: Book;
  writable: boolean;
  slots: ReadonlyMap<string, PageSlot>;
  /** The pages being read, and those that do not read back (why). */
  loading: ReadonlySet<string>;
  broken: ReadonlyMap<string, string>;
  /** A thumbnail's address by page (an object URL, revoked when replaced). */
  thumbs: ReadonlyMap<string, string>;
  /** The page open. */
  current: string;
  /** The pages visited, the last first (their undo steps kept for the first ones). */
  visited: readonly string[];
  /** The skeleton waits to be written. */
  bookDirty: boolean;
  /** The thumbnails behind their pages are being caught up (from the opening of a writable book). */
  thumbsBusy: boolean;
  /** Only thumbnails caught up changed the skeleton: written without a date, the book not edited by them. */
  thumbsDirty: boolean;
  save: SaveState;
  undo: readonly StructureStep[];
  redo: readonly StructureStep[];
  /** The chosen layers of the page open. */
  selection: readonly Id[];
  propsOpen: boolean;
  propsTab: PropsTab;
  /** The Impression tab's alerts: the page open's, or the whole book's. */
  printFilter: PrintFilter;
  grid: boolean;
  marksShown: boolean;
  /** A page to open straight into its main text (a « Page texte » just added). */
  writeOnOpen: string | null;
  /** « Renommer la page »: the Page tab's name focused. */
  naming: boolean;
  /** The versions' window open (« Enregistrer une version… », « Toutes les versions… »). */
  versions: 'save' | 'all' | null;
  /** The window bringing a sound in (`n`: one per opening). */
  soundImport: { n: number; what: SoundImport } | null;
  /** The page the editor is mounted on (its handle in the session's `editor`), null while none. */
  editorPage: string | null;
  /** The page open changed outside its editor (a background applied to it, a version restored): mounted again. */
  generation: number;
  set(patch: Partial<StudioState>): void;
}

export type StudioStore = StoreApi<StudioState>;

export interface StudioInit {
  store: BookStore;
  book: Book;
  writable: boolean;
  thumbs: ReadonlyMap<string, Blob>;
}

/** The page the book opens on: the one edited last, else the first interior page. */
export function firstPage(book: Book): string {
  return book.pages.some(p => p.id === book.lastEditedPageId)
    ? book.lastEditedPageId
    : (book.pages[1] ?? book.pages[0]).id;
}

export function createStudio(init: StudioInit): StudioStore {
  const { book } = init;
  const thumbs = new Map<string, string>();
  for (const ref of book.pages) {
    const blob = init.thumbs.get(ref.id);
    if (blob) thumbs.set(ref.id, URL.createObjectURL(blob));
  }
  const current = firstPage(book);
  return createStore<StudioState>()(set => ({
    id: book.id,
    book,
    writable: init.writable,
    slots: new Map(),
    loading: new Set(),
    broken: new Map(),
    thumbs,
    current,
    visited: [current],
    bookDirty: false,
    thumbsDirty: false,
    thumbsBusy: init.writable,
    save: { kind: 'saved' },
    undo: [],
    redo: [],
    selection: [],
    propsOpen: false,
    propsTab: 'page',
    printFilter: 'page',
    grid: false,
    marksShown: true,
    writeOnOpen: null,
    generation: 0,
    editorPage: null,
    naming: false,
    versions: null,
    soundImport: null,
    set: patch => set(patch),
  }));
}

/** The thumbnails' addresses let go (the studio closes). */
export function releaseThumbs(s: StudioStore) {
  for (const url of s.getState().thumbs.values()) URL.revokeObjectURL(url);
}

const StudioContext = createContext<StudioStore | null>(null);
export const StudioProvider = StudioContext.Provider;

export function useStudioStore(): StudioStore {
  const s = useContext(StudioContext);
  if (!s) throw new Error('outside a studio');
  return s;
}

export function useStudio<T>(pick: (s: StudioState) => T): T {
  return useStore(useStudioStore(), pick);
}

/** The index of the page `id` in the book (-1: none). */
export const indexOf = (book: Book, id: string) => book.pages.findIndex(p => p.id === id);

/** The files the store has (read with the pages, or put): never put again. */
const storedOf = new WeakMap<StudioStore, Set<string>>();
export function stored(s: StudioStore): Set<string> {
  let set = storedOf.get(s);
  if (!set) storedOf.set(s, (set = new Set()));
  return set;
}
