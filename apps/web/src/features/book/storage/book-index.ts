// The index of the books of one server and account (openspec add-book-app, book-storage): a summary of each book
// (`ProjectMeta`: title, author, format, page being edited, count of pages, weight, dates, cover's thumbnail, online
// copy), what the home lists without opening a book. In IndexedDB (`slp-book:<scope>`: a store `books`, key `id`, and
// a store `state` whose `built` says it was made from the books' files once), or in memory with the memory tree. It
// can always be made again from the `book.json` files (books.ts `rebuild`). Its database: index-db.ts.
import { ProjectMetaSchema, type ProjectMeta } from '@slopesque/book';
import { openDb, request, transact } from '../../../lib/idb';
import type { BookFiles } from './files';
import { BOOKS, BUILT, INDEX_DB_PREFIX, INDEX_VERSION, indexUpgrade, rawMetas, STATE } from './index-db';

export interface BookIndex {
  /** Every summary kept (the ones that don't read back left out). */
  all(): Promise<ProjectMeta[]>;
  put(meta: ProjectMeta): Promise<void>;
  remove(id: string): Promise<void>;
  /** Made from the books' files once (a new or emptied index: not yet). */
  built(): Promise<boolean>;
  /** Every summary replaced by these, and the index marked as made. */
  replace(metas: readonly ProjectMeta[]): Promise<void>;
  close(): void;
}

/** A summary as stored, checked (a broken or older one: left out, the index made again finds its book). */
const valid = (raw: unknown): ProjectMeta | null => {
  const r = ProjectMetaSchema.safeParse(raw);
  return r.success ? r.data : null;
};

export class IdbIndex implements BookIndex {
  private constructor(private readonly db: IDBDatabase) {}

  /** The index of `scope`; rejects when IndexedDB refuses to open. */
  static async open(scope: string): Promise<IdbIndex> {
    return new IdbIndex(await openDb(INDEX_DB_PREFIX + scope, INDEX_VERSION, indexUpgrade));
  }

  async all() {
    return (await rawMetas(this.db)).flatMap(r => valid(r) ?? []);
  }

  async put(meta: ProjectMeta) {
    await transact(this.db, BOOKS, 'readwrite', tx => request(tx.objectStore(BOOKS).put(meta)));
  }

  async remove(id: string) {
    await transact(this.db, BOOKS, 'readwrite', tx => request(tx.objectStore(BOOKS).delete(id)));
  }

  async built() {
    const v: unknown = await transact(this.db, STATE, 'readonly', tx => request(tx.objectStore(STATE).get(BUILT)));
    return v === true;
  }

  async replace(metas: readonly ProjectMeta[]) {
    await transact(this.db, [BOOKS, STATE], 'readwrite', async tx => {
      const s = tx.objectStore(BOOKS);
      await request(s.clear());
      for (const m of metas) await request(s.put(m));
      await request(tx.objectStore(STATE).put(true, BUILT));
    });
  }

  close() {
    this.db.close();
  }
}

export class MemoryIndex implements BookIndex {
  private readonly metas = new Map<string, ProjectMeta>();
  private made = false;

  all() {
    return Promise.resolve([...this.metas.values()]);
  }
  put(meta: ProjectMeta) {
    this.metas.set(meta.id, meta);
    return Promise.resolve();
  }
  remove(id: string) {
    this.metas.delete(id);
    return Promise.resolve();
  }
  built() {
    return Promise.resolve(this.made);
  }
  replace(metas: readonly ProjectMeta[]) {
    this.metas.clear();
    for (const m of metas) this.metas.set(m.id, m);
    this.made = true;
    return Promise.resolve();
  }
  close() {}
}

/** The last edited first (the home's order). */
export const byEdit = (a: ProjectMeta, b: ProjectMeta) => b.updatedAt.localeCompare(a.updatedAt);

/** The index made again from every book's `book.json` (one whose skeleton does not read back left out). */
export async function rebuildIndex(files: BookFiles, index: BookIndex, now: number): Promise<ProjectMeta[]> {
  const metas: ProjectMeta[] = [];
  for (const id of await files.ids()) {
    const b = await files.readBook(id);
    if (b?.ok && b.value.id === id) metas.push(await files.meta(id, b.value, now));
  }
  await index.replace(metas);
  return metas.sort(byEdit);
}

/** The index set right against the books' folders: a summary without its folder dropped, a folder without its
 *  summary read (only its files). */
export async function reconcileIndex(files: BookFiles, index: BookIndex, now: number): Promise<ProjectMeta[]> {
  const [ids, metas] = await Promise.all([files.ids(), index.all()]);
  const known = new Set(metas.map(m => m.id)),
    there = new Set(ids);
  const kept = metas.filter(m => there.has(m.id));
  for (const m of metas) if (!there.has(m.id)) await index.remove(m.id);
  for (const id of ids.filter(i => !known.has(i))) {
    const b = await files.readBook(id);
    if (!b?.ok || b.value.id !== id) continue;
    const meta = await files.meta(id, b.value, now);
    await index.put(meta);
    kept.push(meta);
  }
  return kept.sort(byEdit);
}
