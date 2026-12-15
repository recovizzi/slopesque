// The books of Ma Petite Histoire on this device (openspec add-book-app, book-storage): the store of a scope (one
// server and account, the apps' scope) — the OPFS with an index in IndexedDB; the same paths in IndexedDB when there
// is no OPFS; the memory when IndexedDB is missing or refused too (a private window of Firefox: said, MEMORY_ONLY).
// The folder's entry: the app imports storage/ through it only (book-boundaries.mjs); the housekeeping (../housekeep.ts)
// is its own small chunk, loaded by the apps' registry.
import { idbAvailable } from '../../../lib/idb';
import { IdbIndex, MemoryIndex } from './book-index';
import { TreeBooks } from './books';
import { IdbTree } from './idb-tree';
import { webLocks, type BookLocks } from './lock';
import { MemoryTree } from './memory-tree';
import { opfsRoot, OpfsTree, type OpfsDir } from './opfs-tree';
import type { BookStore } from './store';

export type {
  BookStore,
  OpenedBook,
  ReadPage,
  RenderRef,
  RenderShelf,
  Reshape,
  StoreKind,
  VersionBook,
  VersionInfo,
  VersionOrigin,
} from './store';
export { asStorageError, MEMORY_ONLY, MPH_ERRORS, STORAGE_ERRORS, StorageError } from './store';
export { MPH_TYPE } from './mph-zip';
export { sha256 } from './hash';

export interface StoreOptions {
  /** The OPFS's root (the browser's by default; null: none, as where it is missing). */
  opfs?: OpfsDir | null;
  /** IndexedDB may be used (where it is: idbAvailable). */
  idb?: boolean;
  locks?: BookLocks;
  now?: () => number;
}

/** The OPFS's books, their index in IndexedDB. */
export const OpfsBooks = {
  async open(scope: string, root: OpfsDir, o: StoreOptions = {}): Promise<BookStore> {
    const index = await IdbIndex.open(scope);
    return new TreeBooks('opfs', await OpfsTree.open(root, scope), index, o.locks ?? webLocks(), scope, o.now);
  },
};

/** The books as records of IndexedDB, when there is no OPFS. */
export const IdbBooks = {
  async open(scope: string, o: StoreOptions = {}): Promise<BookStore> {
    const [tree, index] = await Promise.all([IdbTree.open(scope), IdbIndex.open(scope)]);
    return new TreeBooks('idb', tree, index, o.locks ?? webLocks(), scope, o.now);
  },
};

/** The books in memory only, for the panel's life. */
export const MemoryBooks = {
  open(scope: string, o: StoreOptions = {}): BookStore {
    return new TreeBooks('memory', new MemoryTree(), new MemoryIndex(), o.locks ?? webLocks(), scope, o.now);
  },
};

/** The books of `scope`: in the OPFS, else in IndexedDB, else in memory (each refusal falls to the next). */
export async function openBooks(scope: string, o: StoreOptions = {}): Promise<BookStore> {
  if (o.idb ?? idbAvailable()) {
    const root = o.opfs === undefined ? await opfsRoot() : o.opfs;
    try {
      if (root) return await OpfsBooks.open(scope, root, o);
    } catch {
      /* the OPFS or the index refused: IndexedDB alone, or the memory */
    }
    try {
      return await IdbBooks.open(scope, o);
    } catch {
      /* refused (a private window): in memory, said by the home */
    }
  }
  return MemoryBooks.open(scope, o);
}

const opened = new Map<string, Promise<BookStore>>();
/** The store of `scope`, opened once for the panel's life (the app's view reads it with `use`). */
export function booksOf(scope: string): Promise<BookStore> {
  let store = opened.get(scope);
  if (!store) opened.set(scope, (store = openBooks(scope)));
  return store;
}
