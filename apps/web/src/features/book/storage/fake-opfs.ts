// A fake origin private file system, for the tests of the books' storage: folders and files
// in memory, what the stores use of the OPFS (opfs-tree.ts) and nothing else — `getDirectoryHandle`, `getFileHandle`,
// `removeEntry`, `entries`, `getFile`, `createWritable` (its content put in place at `close()`, dropped by `abort()`).
// `fs.reads` counts the files read (a test proves a listing opens none); `fs.failWrites` makes every write throw
// before its `close()` (a full disk: the old file must stay whole). As in a browser, the handle of a file removed
// since fails to read it (NotFoundError).
import type { OpfsDir, OpfsFile, OpfsWritable } from './opfs-tree';

const notFound = (name: string) => new DOMException(`${name} not found`, 'NotFoundError');

export interface FakeOpfs {
  root: OpfsDir;
  /** How many times a file was read. */
  reads: number;
  /** Writes throw before their close (QuotaExceededError). */
  failWrites: boolean;
}

export function fakeOpfs(): FakeOpfs {
  const fs = { reads: 0, failWrites: false };

  const removed = new WeakSet<OpfsDir | OpfsFile>();

  function file(): OpfsFile {
    let content = new Blob([]);
    const me: OpfsFile = {
      kind: 'file',
      getFile: () => {
        fs.reads += 1;
        return removed.has(me) ? Promise.reject(notFound('file')) : Promise.resolve(content);
      },
      createWritable: () => {
        let next: Blob | null = new Blob([]);
        const out: OpfsWritable = {
          write: data => {
            if (fs.failWrites) return Promise.reject(new DOMException('The disk is full', 'QuotaExceededError'));
            next = new Blob([next ?? new Blob([]), data]);
            return Promise.resolve();
          },
          close: () => {
            if (next) content = next;
            next = null;
            return Promise.resolve();
          },
          abort: () => {
            next = null;
            return Promise.resolve();
          },
        };
        return Promise.resolve(out);
      },
    };
    return me;
  }

  function dir(): OpfsDir {
    const entries = new Map<string, OpfsDir | OpfsFile>();
    const mismatch = (name: string) => Promise.reject(new DOMException(`${name}: another kind`, 'TypeMismatchError'));
    return {
      kind: 'directory',
      getDirectoryHandle: (name, o) => {
        let e = entries.get(name);
        if (!e && o?.create) entries.set(name, (e = dir()));
        if (!e) return Promise.reject(notFound(name));
        return e.kind === 'directory' ? Promise.resolve(e) : mismatch(name);
      },
      getFileHandle: (name, o) => {
        let e = entries.get(name);
        if (!e && o?.create) entries.set(name, (e = file()));
        if (!e) return Promise.reject(notFound(name));
        return e.kind === 'file' ? Promise.resolve(e) : mismatch(name);
      },
      removeEntry: (name, o) => {
        const e = entries.get(name);
        if (!e) return Promise.reject(notFound(name));
        if (e.kind === 'directory' && !o?.recursive)
          return Promise.reject(new DOMException(`${name} is a folder`, 'InvalidModificationError'));
        entries.delete(name);
        removed.add(e);
        return Promise.resolve();
      },
      entries: async function* () {
        await Promise.resolve();
        yield* [...entries];
      },
    };
  }

  return Object.assign(fs, { root: dir() });
}
