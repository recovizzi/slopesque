// The database of the books' index (`slp-book:<scope>`, book-index.ts): its stores and its records read as they are.
// No model, no zod: the housekeeping's chunk (features/book/housekeep.ts) reads it too.
import { request, transact, type Upgrade } from '../../../lib/idb';

export const INDEX_DB_PREFIX = 'slp-book:';
export const INDEX_VERSION = 1;
export const BOOKS = 'books',
  STATE = 'state',
  BUILT = 'built';

export const indexUpgrade: Upgrade = (db, from) => {
  if (from < 1) {
    db.createObjectStore(BOOKS, { keyPath: 'id' });
    db.createObjectStore(STATE);
  }
};

/** The records of the books, unchecked. */
export function rawMetas(db: IDBDatabase): Promise<unknown[]> {
  return transact(db, BOOKS, 'readonly', tx => request(tx.objectStore(BOOKS).getAll()));
}
