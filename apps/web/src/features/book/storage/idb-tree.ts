// The files kept as records of IndexedDB, by their path, when the OPFS is missing (rule 5): one database per server
// and account (`slp-book-files:<scope>`), one store `files` (key `path`: the file's blob and its size). A write is one
// transaction: the old record stays until it is complete.
import { openDb, request, transact, type Upgrade } from '../../../lib/idb';
import { listOf, parts, type FileTree } from './tree';

export const FILES_DB_PREFIX = 'slp-book-files:';
const VERSION = 1;
const F = 'files';

interface FileRecord {
  path: string;
  blob: Blob;
  size: number;
}

const upgrade: Upgrade = (db, from) => {
  if (from < 1) db.createObjectStore(F, { keyPath: 'path' });
};

const isRecord = (x: unknown): x is FileRecord =>
  typeof x === 'object' && x !== null && 'blob' in x && x.blob instanceof Blob && 'size' in x;

/** The keys under a folder ('' : all). */
const range = (dir: string) => (dir === '' ? undefined : IDBKeyRange.bound(`${dir}/`, `${dir}/￿`));

export class IdbTree implements FileTree {
  private constructor(private readonly db: IDBDatabase) {}

  /** The tree of `scope`; rejects when IndexedDB refuses to open. */
  static async open(scope: string): Promise<IdbTree> {
    return new IdbTree(await openDb(FILES_DB_PREFIX + scope, VERSION, upgrade));
  }

  async read(path: string) {
    const r: unknown = await transact(this.db, F, 'readonly', tx =>
      request(tx.objectStore(F).get(parts(path).join('/'))),
    );
    return isRecord(r) ? r.blob : null;
  }

  write(path: string, data: Blob) {
    const key = parts(path).join('/');
    return transact(this.db, F, 'readwrite', async tx => {
      const s = tx.objectStore(F);
      const old: unknown = await request(s.get(key));
      await request(s.put({ path: key, blob: data, size: data.size } satisfies FileRecord));
      return data.size - (isRecord(old) ? old.size : 0);
    });
  }

  remove(path: string) {
    const key = parts(path).join('/');
    return transact(this.db, F, 'readwrite', async tx => {
      const s = tx.objectStore(F);
      const old: unknown = await request(s.get(key));
      await request(s.delete(key));
      return isRecord(old) ? old.size : 0;
    });
  }

  async removeDir(path: string) {
    const dir = parts(path).join('/');
    await transact(this.db, F, 'readwrite', async tx => {
      const s = tx.objectStore(F);
      if (dir === '') await request(s.clear());
      else await request(s.delete(IDBKeyRange.bound(`${dir}/`, `${dir}/￿`)));
    });
  }

  async list(path: string) {
    const dir = parts(path).join('/');
    const keys = await transact(this.db, F, 'readonly', tx => request(tx.objectStore(F).getAllKeys(range(dir))));
    return listOf(
      keys.map(k => String(k)),
      dir,
    );
  }

  async size(path: string) {
    const dir = parts(path).join('/');
    const all: unknown[] = await transact(this.db, F, 'readonly', tx => request(tx.objectStore(F).getAll(range(dir))));
    return all.reduce<number>((n, r) => n + (isRecord(r) ? r.size : 0), 0);
  }

  close() {
    this.db.close();
  }
}
