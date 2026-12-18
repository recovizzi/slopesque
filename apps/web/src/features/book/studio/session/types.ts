// The types of the studio's session (openspec add-book-app, book-app « Atelier », « Gros livres », « Enregistrement et
// versions »), apart from the work on them: its state (state.ts makes its store), what the work needs (`StudioCtx`,
// `Session`) and the writing's handle (saver.ts). Every file of the session imports its types from here, never from a
// sibling that imports it back.
import type { Binding, Book, Page, PageRef, SoundPlan } from '@slopesque/book';
import type { BlobId, Id, Snapshot } from '@slopesque/draw';
import type { StoreApi } from 'zustand';
import type { DrawEditorHandle } from '../../../draw/editor';
import type { PrintFilter } from '../../print-check/report';
import type { BookStore } from '../../storage';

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

/** What the import window was opened for: a new sound (`turn`: for the page turn, chosen for it once imported), one
 *  replaced by another file, one compressed again (sounds/import.ts). */
export type SoundImport =
  | { kind: 'new'; file: File; turn?: boolean }
  | { kind: 'replace'; file: File; soundId: string }
  | { kind: 'quality'; soundId: string };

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
  marksShown: boolean;
  /** A page to open straight into its main text (a « Page texte » just added). */
  writeOnOpen: string | null;
  /** « Renommer la page »: the Page tab's name focused. */
  naming: boolean;
  /** The versions' window open (« Enregistrer une version… », « Toutes les versions… »). */
  versions: 'save' | 'all' | null;
  /** The window bringing a sound in (`n`: one per opening). */
  soundImport: { n: number; what: SoundImport } | null;
  /** The page the editor is mounted on, null while none. */
  editorPage: string | null;
  /** The handle of the editor mounted on `editorPage` (null while none). */
  editor: DrawEditorHandle | null;
  /** The page open changed outside its editor (a background applied to it, a version restored): mounted again. */
  generation: number;
  set(patch: Partial<StudioState>): void;
}

export type StudioStore = StoreApi<StudioState>;

/** What the studio's work needs: its session's store, the books' store, and what the session keeps while it is open
 *  — the pages being read (one reading at a time), the files the store has (read with the pages, or put: never put
 *  again), the pages the print report last read as they were written (stored-pages.ts). */
export interface StudioCtx {
  s: StudioStore;
  store: BookStore;
  reading: Map<string, Promise<PageSlot | null>>;
  stored: Set<string>;
  lastRead: Map<string, { at: string; page: Page }>;
}

/** The studio's writing (saver.ts). */
export interface Saver {
  /** Something changed: written in a second. */
  touch(): void;
  /** Written now (what waits); true when all of it was. */
  flush(): Promise<boolean>;
  /** A page's file to remove once the skeleton no longer names it. */
  drop(pageId: string): void;
  dispose(): void;
}

/** The session and its writing: what the actions need. */
export interface Session extends StudioCtx {
  saver: Saver;
}
