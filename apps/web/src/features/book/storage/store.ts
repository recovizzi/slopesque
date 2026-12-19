// What the books are kept in (openspec add-book-app, book-storage « Replis du stockage »): one interface, `BookStore`,
// over three trees of files — the OPFS, the same paths in IndexedDB, the memory (books.ts) —, the same tests for the
// three. A book is a folder `projects/<id>/`: `book.json` (its skeleton) written last, `pages/<id>.json` one per page,
// `assets/<sha256>.<ext>` never written twice, `thumbs/`, `versions/`. Its summary is in the index (book-index.ts).
import type { Book, BookWithPages, Page, VersionOrigin } from '@slopesque/book';
import type { ProjectMeta } from './meta';
import { asStoreError } from '../../../lib/storage-error';

/** Where the books are: `memory` survives nothing (said by the app: MEMORY_ONLY). */
export type StoreKind = 'opfs' | 'idb' | 'memory';

/** A book opened: its skeleton, its thumbnails (by page), whether it can be written here (another panel has it:
 *  read only, « Ce livre est ouvert ailleurs »), and what was repaired as it opened (a page without its file made
 *  again blank, a file without its page put aside). */
export type OpenedBook =
  | { ok: true; book: Book; thumbs: Map<string, Blob>; writable: boolean; repaired: string[] }
  | { ok: false; issues: string[] };

export type ReadPage = { ok: true; page: Page } | { ok: false; issues: string[] };

/** A version of a book: its name, where it comes from (a name given by hand, an export, a publication, the state
 *  before a restore), its date. */
export type { VersionOrigin };
export interface VersionInfo {
  id: string;
  name: string;
  origin: VersionOrigin;
  at: string;
}

/** A version opened to be read (« Ouvrir en lecture »): its skeleton and its pages, nothing written. */
export interface VersionBook {
  book: Book;
  readPage(pageId: string): Promise<ReadPage>;
}

/** A copy made otherwise than byte for byte (« Dupliquer vers un autre format »): the skeleton and each page made
 *  again by the model. */
export interface Reshape {
  book(book: Book): Book;
  page(page: Page, book: Book): Page;
}

/** A picture of the render cache: what was rendered (a page's id, `spine`, `endpaper`), for which target, its key
 *  (the content and the spec: @slopesque/book render/render-key.ts) and its type. */
export interface RenderRef {
  what: string;
  target: string;
  key: string;
  type: string;
}

/** The books' render cache (`render-cache/` in a book's folder): derived, never exported nor copied. */
export interface RenderShelf {
  read(id: string, r: RenderRef): Promise<Blob | null>;
  /** Kept only where the book is open here with its lock: false when it was not. */
  write(id: string, r: RenderRef, blob: Blob): Promise<boolean>;
}

export interface BookStore {
  readonly kind: StoreKind;
  readonly renders: RenderShelf;
  /** Every book's summary, from the index alone (made from the books' files the first time), the last edited first. */
  list(): Promise<ProjectMeta[]>;
  /** The index set right against the books' folders (one listing, no file read but those of a book it misses). */
  reconcile(): Promise<ProjectMeta[]>;
  /** The index made again from every `book.json`. */
  rebuild(): Promise<ProjectMeta[]>;
  /** A new book: its pages, then its skeleton, then its summary. */
  create(b: BookWithPages): Promise<ProjectMeta>;
  /** The book opened here, writable when no other panel has it (a lock until `close`). */
  open(id: string): Promise<OpenedBook>;
  close(id: string): void;
  readPage(id: string, pageId: string): Promise<ReadPage>;
  /** One page's file, and nothing else. */
  writePage(id: string, page: Page): Promise<void>;
  /** The file of a page the skeleton no longer names (removed from the book, the skeleton written first); a page it
   *  still names is kept. */
  removePage(id: string, pageId: string): Promise<void>;
  /** The skeleton, written after its pages; its summary updated. */
  writeBook(id: string, book: Book): Promise<ProjectMeta>;
  /** A picture, a sound, a font: kept once, by its SHA-256; its id. */
  putAsset(id: string, blob: Blob): Promise<string>;
  asset(id: string, assetId: string): Promise<Blob | null>;
  /** A page's thumbnail for its content `hash` (its older ones gone). */
  putThumb(id: string, pageId: string, hash: string, blob: Blob): Promise<void>;
  thumbs(id: string): Promise<Map<string, Blob>>;
  versions(id: string): Promise<VersionInfo[]>;
  /** The cover's thumbnail as the version kept it (null: none). */
  versionCover(id: string, versionId: string): Promise<Blob | null>;
  /** A version as it was, read without restoring it. */
  readVersion(id: string, versionId: string): Promise<VersionBook>;
  /** The book as it is now, kept as a version (pages unchanged since the last version not copied again). */
  saveVersion(id: string, v: { name: string; origin: VersionOrigin }): Promise<VersionInfo>;
  /** The book made again as the version was (a version of the state before it kept first); its new skeleton. */
  restore(id: string, versionId: string): Promise<Book>;
  removeVersion(id: string, versionId: string): Promise<void>;
  /** The files nothing uses any more (neither the book nor a version) deleted; the bytes freed. */
  sweep(id: string): Promise<number>;
  rename(id: string, title: string): Promise<ProjectMeta>;
  /** The book saved outside the extension now (a `.mph`): its backup's date (the reminder goes). */
  backedUp(id: string): Promise<ProjectMeta>;
  /** Its online copy as the server says it now (« Prolonger », « Retirer… » from « Mes livres en ligne »), the book
   *  not counted as edited. */
  setPublish(id: string, publish: Book['publish']): Promise<ProjectMeta>;
  /** A copy under a new id, never published, never backed up. */
  duplicate(id: string, o: { title: string; reshape?: Reshape }): Promise<ProjectMeta>;
  /** Deleted for good: its folder and its summary. */
  remove(id: string): Promise<void>;
  /** The project in a `.mph` file (without its versions), and the file's name (`<slug>.mph`). */
  exportMph(id: string): Promise<{ blob: Blob; name: string }>;
  /** A `.mph` read into a new book (refused whole, with the reason: StorageError `mph`). */
  importMph(file: Blob): Promise<ProjectMeta>;
  /** What the book weighs, or all of them. */
  bytes(id?: string): Promise<number>;
}

/** Why storing failed, said as is to the player. */
export type StorageFailure = 'quota' | 'locked' | 'gone' | 'exists' | 'broken';
export class StorageError extends Error {
  constructor(
    readonly failure: StorageFailure | 'mph',
    message = failure === 'mph' ? MPH_ERRORS.invalid : STORAGE_ERRORS[failure],
  ) {
    super(message);
    this.name = 'StorageError';
  }
}
export const STORAGE_ERRORS: Record<StorageFailure, string> = {
  quota: 'Plus de place sur cet appareil.',
  locked: 'Ce livre est ouvert ailleurs.',
  gone: 'Ce livre n’est plus sur cet appareil.',
  exists: 'Ce livre existe déjà.',
  broken: 'L’enregistrement a échoué.',
};
/** Why a `.mph` was refused (packages/book mph.ts `MphRefusal`, and a file that is no project). */
export const MPH_ERRORS = {
  'not-zip': 'Ce fichier n’est pas un projet Ma Petite Histoire (.mph).',
  newer: 'Ce projet vient d’une version plus récente : mets l’extension à jour.',
  invalid: 'Ce projet est abîmé : il ne s’ouvre pas.',
  'missing-page': 'Ce projet est incomplet : une page manque.',
  'missing-asset': 'Ce projet est incomplet : une image, un son ou une police manque.',
} as const;
/** The one sentence for working in memory only (no IndexedDB: a private window). */
export const MEMORY_ONLY = 'Tes livres ne seront pas gardés après la fermeture du panneau : télécharge le projet.';

/** Any failure of the stores, as a StorageError (a full disk: `QuotaExceededError`). */
export const asStorageError = (e: unknown): StorageError =>
  asStoreError(
    e,
    (x): x is StorageError => x instanceof StorageError,
    kind => new StorageError(kind),
  );
