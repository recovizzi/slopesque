// Dessin's projects on the device (design.md § 11), in the database of their scope (db.ts): a save is ONE
// transaction — the new blobs, the project, the blobs no longer referenced deleted.
import { newId, type BlobId, type DrawDocument } from '@slopesque/draw';
import { openDb, request, transact } from '../../../../lib/idb';
import type { DrawBlobs } from '../../editor';
import { MAX_PROJECTS, StorageError, asStorageError, byOpening, type ProjectMeta } from './rules';
import { B, DB_VERSION, P, dbName, drop, sweepDb, upgrade } from './db';
import { askPersist, contentOf, newMeta, opened, type NewProject, type ProjectStore } from './store';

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
      for (const k of stored) if (!c.referenced.has(k[1])) await request(b.delete(k));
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

  sweep(now: number) {
    return sweepDb(this.db, now).catch((e: unknown) => {
      throw asStorageError(e);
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
