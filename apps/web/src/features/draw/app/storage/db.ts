// The database of Dessin's projects (design.md § 11): one per server and account (`slp-draw:<scope>`, the scope of the
// apps' memory), four stores — `projects` (key `id`: what the home lists and nothing more — the meta and the preview,
// a small WebP of the work, its first frame for an animation, with the save it shows; index `openedAt`), `docs` (key
// `id`: the project's document, read only to open it), `blobs` (key `[project, id]`, index `project`: a blob belongs
// to its project, so deleting a project deletes its blobs) and `history` (key `[project, key]`, index `project`: its
// kept undo steps, one record each — a save writes only the new ones —, their order in the project's `history`).
// Version 2 added `history` (a project of version 1 has none and opens as before); version 3 took the document out of
// `projects` (`docs`), so that listing the projects reads at most ten small records, moved in the upgrade itself:
// every project kept, its document, blobs and steps untouched (a preview of an animation made before marked stale:
// made again from its first frame at its next opening). Apart from the store (device.ts) so that the housekeeping's
// chunk stays small: no model, no zod.
import { request, transact, type Upgrade } from '../../../../lib/idb';
import { KEEP_MS } from './rules';

export const DB_PREFIX = 'slp-draw:';
export const DB_VERSION = 3;
export const dbName = (scope: string) => DB_PREFIX + scope;

export const P = 'projects',
  D = 'docs',
  B = 'blobs',
  H = 'history';
/** Every store a project spans. */
export const ALL = [P, D, B, H];

/** A project's record in `projects` as version 2 wrote it: its document inside. */
interface V2Record {
  id: string;
  doc?: unknown;
  thumb?: Blob | null;
  animated?: boolean;
  savedAt?: number;
}

/** Builds or migrates the stores, up to the version being opened (`db.version`: an older one stays as it was). */
export const upgrade: Upgrade = (db, from, tx) => {
  if (from < 1) {
    db.createObjectStore(P, { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
    db.createObjectStore(B, { keyPath: ['project', 'id'] }).createIndex('project', 'project');
  }
  if (from < 2) db.createObjectStore(H, { keyPath: ['project', 'key'] }).createIndex('project', 'project');
  if (from < 3 && db.version >= 3) {
    const docs = db.createObjectStore(D, { keyPath: 'id' });
    // each project's document moved, in the upgrade's own transaction (nothing else can open the base meanwhile)
    const cursor = tx.objectStore(P).openCursor();
    cursor.onsuccess = () => {
      const c = cursor.result;
      if (!c) return;
      const { doc, ...meta } = c.value as V2Record;
      docs.put({ id: meta.id, doc });
      const still = meta.thumb && !meta.animated; // a still work's preview is its picture: kept as it shows
      c.update({ ...meta, thumb: meta.thumb ?? null, thumbAt: still ? (meta.savedAt ?? 0) : 0 });
      c.continue();
    };
  }
};

/** Projects deleted with their preview, document, blobs and history, in the transaction of `tx` (over ALL). */
export async function drop(tx: IDBTransaction, ids: readonly string[]) {
  const [p, d, b, h] = ALL.map(n => tx.objectStore(n));
  for (const id of ids) {
    await request(p.delete(id));
    await request(d.delete(id));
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
