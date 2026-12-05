// The database of Dessin's projects (design.md § 11): one per server and account (`slp-draw:<scope>`, the scope of the
// apps' memory), three stores — `projects` (key `id`: the meta, the document, the WebP thumbnail; index `openedAt`),
// `blobs` (key `[project, id]`, index `project`: a blob belongs to its project, so deleting a project deletes its
// blobs) and, since version 2, `history` (key `[project, key]`, index `project`: its kept undo steps, one record each
// — a save writes only the new ones —, their order in the project's `history`; apart so that listing the projects
// never reads them; a project of version 1 has none and opens as before). Apart from the store (device.ts) so that
// the housekeeping's chunk stays small: no model, no zod.
import { request, transact, type Upgrade } from '../../../../lib/idb';
import { KEEP_MS } from './rules';

export const DB_PREFIX = 'slp-draw:';
export const DB_VERSION = 2;
export const dbName = (scope: string) => DB_PREFIX + scope;

export const P = 'projects',
  B = 'blobs',
  H = 'history';
/** Every store a project spans. */
export const ALL = [P, B, H];
export const upgrade: Upgrade = (db, from) => {
  if (from < 1) {
    db.createObjectStore(P, { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
    db.createObjectStore(B, { keyPath: ['project', 'id'] }).createIndex('project', 'project');
  }
  if (from < 2) db.createObjectStore(H, { keyPath: ['project', 'key'] }).createIndex('project', 'project');
};

/** Projects deleted with their blobs and their history, in the transaction of `tx` (over ALL). */
export async function drop(tx: IDBTransaction, ids: readonly string[]) {
  const [p, b, h] = ALL.map(n => tx.objectStore(n));
  for (const id of ids) {
    await request(p.delete(id));
    for (const s of [b, h])
      for (const k of await request(s.index('project').getAllKeys(id))) await request(s.delete(k));
  }
}

/** The projects opened for the last time 30 days ago or more, deleted with their blobs; how many. */
export function sweepDb(db: IDBDatabase, now: number) {
  return transact(db, ALL, 'readwrite', async tx => {
    const p = tx.objectStore(P);
    const old = (await request(p.index('openedAt').getAllKeys(IDBKeyRange.upperBound(now - KEEP_MS)))) as string[];
    await drop(tx, old);
    return old.length;
  });
}
