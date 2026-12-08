// Dessin's projects on the device (design.md § 11), in the database of their scope (db.ts): a save is ONE
// transaction — the new blobs, the document, the project, its new kept undo steps (and their order), the blobs and
// steps no longer referenced deleted; the list reads the projects' records only (meta and preview).
import { newId, type BlobId, type KeptStep } from '@slopesque/draw';
import { openDb, request, transact } from '../../../../lib/idb';
import { MAX_PROJECTS, StorageError, asStorageError, byOpening, type ProjectMeta } from './rules';
import { ALL, B, D, DB_VERSION, H, P, dbName, drop, sweepDb, upgrade } from './db';
import { askPersist, contentOf, newMeta, opened, type NewProject, type ProjectStore, type Work } from './store';

interface ProjectRecord extends ProjectMeta {
  /** The preview, and the save it shows (`savedAt`; 0: none, or one to make again). */
  thumb: Blob | null;
  thumbAt: number;
  /** The keys of its kept undo steps, the newest first (absent: a project of version 1, none). */
  history?: string[];
}
interface DocRecord {
  id: string;
  doc: unknown;
}
interface BlobRecord {
  project: string;
  id: BlobId;
  blob: Blob;
}

interface StepRecord extends KeptStep {
  project: string;
}

/** The stores of one transaction. */
interface Stores {
  p: IDBObjectStore;
  d: IDBObjectStore;
  b: IDBObjectStore;
  h: IDBObjectStore;
  tx: IDBTransaction;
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

  private run<T>(mode: IDBTransactionMode, work: (s: Stores) => Promise<T>) {
    return transact(this.db, ALL, mode, tx =>
      work({ p: tx.objectStore(P), d: tx.objectStore(D), b: tx.objectStore(B), h: tx.objectStore(H), tx }),
    ).catch((e: unknown) => {
      throw asStorageError(e);
    });
  }

  private async record(p: IDBObjectStore, id: string) {
    const r = (await request(p.get(id))) as ProjectRecord | undefined;
    if (!r) throw new StorageError('gone');
    return r;
  }

  async list() {
    const all = await this.run('readonly', ({ p }) => request(p.getAll()) as Promise<ProjectRecord[]>);
    return byOpening(
      all.map(r => ({ ...metaOf(r), thumb: r.thumb, fresh: r.thumb !== null && r.thumbAt >= r.savedAt })),
    );
  }

  async create({ name, doc, blobs }: NewProject) {
    const c = contentOf({ doc, blobs, past: [] });
    const meta = newMeta(newId(), name, Date.now(), c);
    const before = await this.run('readwrite', async ({ p, d, b }) => {
      const count = await request(p.count());
      if (count >= MAX_PROJECTS) throw new StorageError('full');
      await request(p.add({ ...meta, thumb: null, thumbAt: 0 } satisfies ProjectRecord));
      await request(d.put({ id: meta.id, doc: c.doc } satisfies DocRecord));
      for (const [id, blob] of c.blobs) await request(b.put({ project: meta.id, id, blob } satisfies BlobRecord));
      return count;
    });
    if (before === 0) askPersist();
    return meta;
  }

  async open(id: string) {
    const { meta, doc, blobs, steps } = await this.run('readwrite', async ({ p, d, b, h }) => {
      const r = await this.record(p, id);
      const next = { ...r, openedAt: Date.now() };
      await request(p.put(next));
      const stored = (await request(d.get(id))) as DocRecord | undefined;
      const rows = (await request(b.index('project').getAll(id))) as BlobRecord[];
      const kept = new Map(((await request(h.index('project').getAll(id))) as StepRecord[]).map(s => [s.key, s]));
      const steps = (r.history ?? []).map(key => kept.get(key));
      return { meta: metaOf(next), doc: stored?.doc, blobs: new Map(rows.map(x => [x.id, x.blob])), steps };
    });
    return opened(meta, doc, blobs, steps);
  }

  async save(id: string, work: Work) {
    return this.run('readwrite', async ({ p, d, b, h }) => {
      const r = await this.record(p, id);
      const stored = (await request(b.index('project').getAllKeys(id))) as [string, BlobId][];
      const have = new Set(stored.map(k => k[1]));
      const c = contentOf(work, blobId => have.has(blobId)); // no await before the next request: the transaction lives
      const keys = new Set(c.steps.map(s => s.key));
      const steps = (await request(h.index('project').getAllKeys(id))) as [string, string][];
      for (const k of steps) if (!keys.has(k[1])) await request(h.delete(k));
      const written = new Set(steps.map(k => k[1]));
      for (const s of c.steps)
        if (!written.has(s.key)) await request(h.put({ ...s, project: id } satisfies StepRecord));
      for (const k of stored) if (!c.referenced.has(k[1])) await request(b.delete(k));
      for (const [blobId, blob] of c.blobs)
        if (!have.has(blobId)) await request(b.put({ project: id, id: blobId, blob } satisfies BlobRecord));
      await request(d.put({ id, doc: c.doc } satisfies DocRecord));
      const next: ProjectRecord = {
        ...r,
        savedAt: Date.now(),
        bytes: c.bytes,
        layers: c.layers,
        animated: c.animated,
        history: c.steps.map(s => s.key),
      };
      await request(p.put(next));
      return metaOf(next);
    });
  }

  async preview(id: string, picture: Blob) {
    await this.run('readwrite', async ({ p }) => {
      const r = await this.record(p, id);
      await request(p.put({ ...r, thumb: picture, thumbAt: r.savedAt } satisfies ProjectRecord));
    });
  }

  async rename(id: string, name: string) {
    await this.run('readwrite', async ({ p }) => {
      await request(p.put({ ...(await this.record(p, id)), name }));
    });
  }

  async duplicate(id: string, name: string) {
    return this.run('readwrite', async ({ p, d, b, h }) => {
      if ((await request(p.count())) >= MAX_PROJECTS) throw new StorageError('full');
      const r = await this.record(p, id);
      const now = Date.now();
      const thumbAt = r.thumbAt >= r.savedAt ? now : 0; // a fresh preview stays fresh
      const copy: ProjectRecord = { ...r, id: newId(), name, createdAt: now, openedAt: now, savedAt: now, thumbAt };
      await request(p.add(copy));
      const doc = (await request(d.get(id))) as DocRecord | undefined;
      await request(d.put({ id: copy.id, doc: doc?.doc } satisfies DocRecord));
      const rows = (await request(b.index('project').getAll(id))) as BlobRecord[];
      for (const x of rows) await request(b.put({ ...x, project: copy.id } satisfies BlobRecord));
      const steps = (await request(h.index('project').getAll(id))) as StepRecord[];
      for (const s of steps) await request(h.put({ ...s, project: copy.id } satisfies StepRecord));
      return metaOf(copy);
    });
  }

  async remove(id: string) {
    await this.run('readwrite', ({ tx }) => drop(tx, [id]));
  }

  sweep(now: number) {
    return sweepDb(this.db, now).catch((e: unknown) => {
      throw asStorageError(e);
    });
  }

  close() {
    this.db.close();
  }
}
