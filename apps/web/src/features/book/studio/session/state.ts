// The studio's session of an open book (openspec add-book-app, book-app « Atelier », « Gros livres », « Enregistrement
// et versions »): one store per opening. The skeleton (`book`), the pages loaded — their content, the blobs their
// drawing and its undo steps name, those steps (the editor's past, kept for the last pages visited), whether they
// wait to be written —, the thumbnails, the page open, the structure's own history (the sounds' changes in it too),
// the saving state and what the studio shows (the properties' drawer and its tab, the print marks); its types in
// types.ts. The work is in the sibling files: pages.ts (loading, unloading), saver.ts (writing), structure.ts (pages
// added, moved, removed; the history), checks.ts (the print alerts marked « Contrôlé »), thumbs.ts.
import type { Book } from '@slopesque/book';
import { createContext, useContext } from 'react';
import { createStore, useStore } from 'zustand';
import type { DrawEditorHandle } from '../../../draw/editor';
import type { BookStore } from '../../storage';
import type { PageSlot, StudioCtx, StudioState, StudioStore } from './types';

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

/** What the work on a session needs, its memories empty (the session opened). */
export const studioCtx = (s: StudioStore, store: BookStore): StudioCtx => ({
  s,
  store,
  reading: new Map<string, Promise<PageSlot | null>>(),
  stored: new Set(),
  lastRead: new Map(),
});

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
    marksShown: true,
    writeOnOpen: null,
    generation: 0,
    editorPage: null,
    editor: null,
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

/** The handle of the editor mounted on the page open (null: none mounted there yet). */
export const useMountedEditor = (): DrawEditorHandle | null =>
  useStudio(s => (s.editorPage === s.current ? s.editor : null));

/** The index of the page `id` in the book (-1: none). */
export const indexOf = (book: Book, id: string) => book.pages.findIndex(p => p.id === id);
