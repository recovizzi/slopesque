// Our small promise wrapper of IndexedDB (openspec add-draw-app, design.md § 11): open a database with its upgrade,
// run a transaction, a request as a promise, list and delete databases. No dependency (`idb` is ISC, outside the
// licences we take). What a store keeps is its owner's (features/draw/app/storage/).
//
// A transaction's work may await only the requests of that transaction (`request`): awaiting anything else (a fetch,
// an encoding) lets the transaction commit early, and the next request throws `TransactionInactiveError`.

/** Builds or migrates the database's stores: `from` is the version found (0: a new database). */
export type Upgrade = (db: IDBDatabase, from: number, tx: IDBTransaction) => void;

/** IndexedDB is there (a private window of Firefox may still refuse to open: `openDb` rejects then). */
export const idbAvailable = () => typeof indexedDB !== 'undefined' && indexedDB !== null;

/** A request's result, or its error. */
export function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error('IndexedDB request failed'));
  });
}

/** Opens `name` at `version`, built or migrated by `upgrade`; closed by itself when another page needs a newer
 *  version (it would wait for us forever). Rejects when the database can't be opened (refused, broken). */
export function openDb(name: string, version: number, upgrade: Upgrade): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let r: IDBOpenDBRequest;
    try {
      r = indexedDB.open(name, version);
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    r.onupgradeneeded = e => {
      if (r.transaction) upgrade(r.result, e.oldVersion, r.transaction);
    };
    r.onsuccess = () => {
      const db = r.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
    r.onerror = () => reject(r.error ?? new Error(`IndexedDB ${name} can't be opened`));
    // blocked: an older connection is still open; ours close on `versionchange`, so it goes on once they have
  });
}

/** Runs `work` in one transaction over `stores`: resolves with its value once the transaction is complete (written),
 *  rejects with the transaction's error — or the work's own, the transaction then aborted, nothing written. */
export function transact<T>(
  db: IDBDatabase,
  stores: string | string[],
  mode: IDBTransactionMode,
  work: (tx: IDBTransaction) => T | Promise<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try {
      tx = db.transaction(stores, mode);
    } catch (e) {
      reject(e instanceof Error ? e : new Error(String(e)));
      return;
    }
    let value: T;
    let failure: unknown = null;
    tx.oncomplete = () => resolve(value);
    tx.onerror = () => {
      failure ??= tx.error;
    };
    tx.onabort = () => reject(failure ?? tx.error ?? new Error('IndexedDB transaction aborted'));
    Promise.resolve()
      .then(() => work(tx))
      .then(
        v => {
          value = v;
        },
        (e: unknown) => {
          failure = e;
          try {
            tx.abort();
          } catch {
            /* already finished: its own error is said by onabort or oncomplete */
          }
        },
      );
  });
}

/** The databases' names of this origin, or null where the browser can't list them. */
export async function listDatabases(): Promise<string[] | null> {
  if (!idbAvailable() || typeof indexedDB.databases !== 'function') return null;
  try {
    return (await indexedDB.databases()).flatMap(d => (d.name ? [d.name] : []));
  } catch {
    return null;
  }
}

/** Deletes the database `name` (nothing when there is none). */
export function deleteDb(name: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.deleteDatabase(name);
    r.onsuccess = () => resolve();
    r.onerror = () => reject(r.error ?? new Error(`IndexedDB ${name} can't be deleted`));
  });
}
