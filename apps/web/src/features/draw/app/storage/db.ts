// The database of Dessin's projects (design.md § 11): one per server and account (`slp-draw:<scope>`, the scope of the
// apps' memory), two stores — `projects` (key `id`: the meta, the document, the WebP thumbnail; index `openedAt`) and
// `blobs` (key `[project, id]`, index `project`: a blob belongs to its project, so deleting a project deletes its
// blobs). Apart from the store (device.ts) so that the housekeeping's chunk stays small: no model, no zod.
import { request, transact, type Upgrade } from '../../../../lib/idb';
import { KEEP_MS } from './rules';

export const DB_PREFIX = 'slp-draw:';
export const DB_VERSION = 1;
export const dbName = (scope: string) => DB_PREFIX + scope;

export const P = 'projects',
  B = 'blobs';
export const upgrade: Upgrade = (db, from) => {
  if (from < 1) {
    db.createObjectStore(P, { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
    db.createObjectStore(B, { keyPath: ['project', 'id'] }).createIndex('project', 'project');
  }
};

/** Projects deleted with their blobs, in the transaction of `p` and `b`. */
export async function drop(p: IDBObjectStore, b: IDBObjectStore, ids: readonly string[]) {
  for (const id of ids) {
    await request(p.delete(id));
    for (const k of await request(b.index('project').getAllKeys(id))) await request(b.delete(k));
  }
}

/** The projects opened for the last time 30 days ago or more, deleted with their blobs; how many. */
export function sweepDb(db: IDBDatabase, now: number) {
  return transact(db, [P, B], 'readwrite', async tx => {
    const p = tx.objectStore(P);
    const old = (await request(p.index('openedAt').getAllKeys(IDBKeyRange.upperBound(now - KEEP_MS)))) as string[];
    await drop(p, tx.objectStore(B), old);
    return old.length;
  });
}
