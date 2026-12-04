// Dessin's projects on the device (design.md § 11): one IndexedDB database per server and account
// (`slp-draw:<scope>`, the scope of the apps' memory), two stores — `projects` (key `id`: the meta, the document, the
// WebP thumbnail; index `openedAt`) and `blobs` (key `[project, id]`, index `project`: a blob belongs to its project,
// so deleting a project deletes its blobs). A save is ONE transaction: the new blobs, the project, the blobs no longer
// referenced deleted.
import { newId, type BlobId, type DrawDocument } from '@slopesque/draw';
import { openDb, request, transact, type Upgrade } from '../../../../lib/idb';
import type { DrawBlobs } from '../../editor';
import { KEEP_MS, MAX_PROJECTS, StorageError, asStorageError, byOpening, type ProjectMeta } from './rules';
import { askPersist, contentOf, newMeta, opened, type NewProject, type ProjectStore } from './store';

export const DB_PREFIX = 'slp-draw:';
export const DB_VERSION = 1;
export const dbName = (scope: string) => DB_PREFIX + scope;

const P = 'projects',
  B = 'blobs';
export const upgrade: Upgrade = (db, from) => {
  if (from < 1) {
    db.createObjectStore(P, { keyPath: 'id' }).createIndex('openedAt', 'openedAt');
    db.createObjectStore(B, { keyPath: ['project', 'id'] }).createIndex('project', 'project');
  }
};

interface ProjectRecord extends ProjectMeta {
  doc: unknown;
  thumb: Blob | null;
}
interface BlobRecord {
  project: string;
  id: BlobId;
  blob: Blob;
}

const metaOf = (r: ProjectRecord): ProjectMeta => ({
  id: r.id,
  name: r.name,
  createdAt: r.createdAt,
  openedAt: r.openedAt,
  savedAt: r.savedAt,
  bytes: r.bytes,
  layers: r.layers,
  animated: r.animated,
});

/** The database of `scope`, opened (rejects when IndexedDB refuses: the caller works in memory). */
export const openDevice = async (scope: string) => new DeviceProjects(await openDb(dbName(scope), DB_VERSION, upgrade));

export class DeviceProjects implements ProjectStore {
  readonly kind = 'device';
  constructor(private readonly db: IDBDatabase) {}

  private run<T>(mode: IDBTransactionMode, work: (p: IDBObjectStore, b: IDBObjectStore) => Promise<T>) {
    return transact(this.db, [P, B], mode, tx => work(tx.objectStore(P), tx.objectStore(B))).catch((e: unknown) => {
      throw asStorageError(e);
    });
  }

  private async record(p: IDBObjectStore, id: string) {
    const r = (await request(p.get(id))) as ProjectRecord | undefined;
    if (!r) throw new StorageError('gone');
    return r;
  }

  async list() {
    const all = await this.run('readonly', p => request(p.getAll()) as Promise<ProjectRecord[]>);
    return byOpening(all.map(r => ({ ...metaOf(r), thumb: r.thumb })));
  }

  async create({ name, doc, blobs }: NewProject) {
    const c = contentOf(doc, blobs);
    const meta = newMeta(newId(), name, Date.now(), c);
    const before = await this.run('readwrite', async (p, b) => {
      const count = await request(p.count());
      if (count >= MAX_PROJECTS) throw new StorageError('full');
      await request(p.add({ ...meta, doc, thumb: null } satisfies ProjectRecord));
      for (const [id, blob] of c.blobs) await request(b.put({ project: meta.id, id, blob } satisfies BlobRecord));
      return count;
    });
    if (before === 0) askPersist();
    return meta;
  }

  async open(id: string) {
    const { meta, doc, blobs } = await this.run('readwrite', async (p, b) => {
      const r = await this.record(p, id);
      const next = { ...r, openedAt: Date.now() };
      await request(p.put(next));
      const rows = (await request(b.index('project').getAll(id))) as BlobRecord[];
      return { meta: metaOf(next), doc: r.doc, blobs: new Map(rows.map(x => [x.id, x.blob])) };
    });
    return opened(meta, doc, blobs);
  }

  async save(id: string, doc: DrawDocument, blobs: DrawBlobs, thumb?: Blob | null) {
    const c = contentOf(doc, blobs);
    return this.run('readwrite', async (p, b) => {
      const r = await this.record(p, id);
      const stored = (await request(b.index('project').getAllKeys(id))) as [string, BlobId][];
      const have = new Set(stored.map(k => k[1]));
      for (const k of stored) if (!c.blobs.has(k[1])) await request(b.delete(k));
      for (const [blobId, blob] of c.blobs)
        if (!have.has(blobId)) await request(b.put({ project: id, id: blobId, blob } satisfies BlobRecord));
      const next: ProjectRecord = {
        ...r,
        doc,
        thumb: thumb === undefined ? r.thumb : thumb,
        savedAt: Date.now(),
        bytes: c.bytes,
        layers: c.layers,
        animated: c.animated,
      };
      await request(p.put(next));
      return metaOf(next);
    });
  }

  async rename(id: string, name: string) {
    await this.run('readwrite', async p => {
      await request(p.put({ ...(await this.record(p, id)), name }));
    });
  }

  async duplicate(id: string, name: string) {
    return this.run('readwrite', async (p, b) => {
      if ((await request(p.count())) >= MAX_PROJECTS) throw new StorageError('full');
      const r = await this.record(p, id);
      const now = Date.now();
      const copy: ProjectRecord = { ...r, id: newId(), name, createdAt: now, openedAt: now, savedAt: now };
      await request(p.add(copy));
      const rows = (await request(b.index('project').getAll(id))) as BlobRecord[];
      for (const x of rows) await request(b.put({ ...x, project: copy.id } satisfies BlobRecord));
      return metaOf(copy);
    });
  }

  async remove(id: string) {
    await this.run('readwrite', (p, b) => drop(p, b, [id]));
  }

  async sweep(now: number) {
    return this.run('readwrite', async (p, b) => {
      const old = (await request(p.index('openedAt').getAllKeys(IDBKeyRange.upperBound(now - KEEP_MS)))) as string[];
      await drop(p, b, old);
      return old.length;
    });
  }

  async usage() {
    try {
      const e = await navigator.storage?.estimate?.();
      if (e?.usage !== undefined) return e.usage;
    } catch {
      /* not offered: our own count */
    }
    return (await this.list()).reduce((n, x) => n + x.bytes + (x.thumb?.size ?? 0), 0);
  }

  close() {
    this.db.close();
  }
}

/** Projects deleted with their blobs, in the transaction of `p` and `b`. */
async function drop(p: IDBObjectStore, b: IDBObjectStore, ids: readonly string[]) {
  for (const id of ids) {
    await request(p.delete(id));
    for (const k of await request(b.index('project').getAllKeys(id))) await request(b.delete(k));
  }
}
