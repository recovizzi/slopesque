// The files in the origin private file system (OPFS), under `book/<scope>/` (openspec add-book-app, book-storage): the
// books' first home, the same for the panel on every site. A file is written by `createWritable()` — a swap file the
// browser puts in its place at `close()`, so an interrupted write leaves the old file whole. Only what the stores use
// of the OPFS is typed here (the test's fake has just that: src/testing/opfs.ts).
import { parts, split, type FileTree } from './tree';

export interface OpfsWritable {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
  abort(reason?: unknown): Promise<void>;
}
export interface OpfsFile {
  readonly kind: 'file';
  getFile(): Promise<Blob>;
  createWritable(): Promise<OpfsWritable>;
}
export interface OpfsDir {
  readonly kind: 'directory';
  getDirectoryHandle(name: string, options?: { create?: boolean }): Promise<OpfsDir>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<OpfsFile>;
  removeEntry(name: string, options?: { recursive?: boolean }): Promise<void>;
  entries(): AsyncIterable<[string, OpfsDir | OpfsFile]>;
}

/** The folder of all the books, under the OPFS's root. */
const ROOT = 'book';

/** A missing entry (NotFoundError, TypeMismatchError): nothing there. */
const missing = (e: unknown) => e instanceof DOMException && /NotFound|TypeMismatch/.test(e.name);

/** The OPFS's root, or null where there is none we can write (no OPFS, or no `createWritable`: Safari's main thread). */
export async function opfsRoot(): Promise<OpfsDir | null> {
  try {
    const getDirectory = typeof navigator !== 'undefined' ? navigator.storage?.getDirectory : undefined;
    if (typeof getDirectory !== 'function') return null;
    const root: OpfsDir = await navigator.storage.getDirectory();
    const probe = await root.getFileHandle('.slp-probe', { create: true });
    if (typeof probe.createWritable !== 'function') return null;
    await root.removeEntry('.slp-probe');
    return root;
  } catch {
    return null; // refused (a private window), or broken
  }
}

export class OpfsTree implements FileTree {
  private constructor(private readonly base: OpfsDir) {}

  /** The tree of `scope` under `root` (`book/<scope>/`, the scope encoded: it holds a server's address). */
  static async open(root: OpfsDir, scope: string): Promise<OpfsTree> {
    const books = await root.getDirectoryHandle(ROOT, { create: true });
    return new OpfsTree(await books.getDirectoryHandle(encodeURIComponent(scope), { create: true }));
  }

  /** The folder at `path`, made when `create`; null when it is missing. */
  private async dir(path: string, create: boolean): Promise<OpfsDir | null> {
    let d = this.base;
    try {
      for (const p of parts(path)) d = await d.getDirectoryHandle(p, { create });
      return d;
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
  }

  private async file(path: string): Promise<OpfsFile | null> {
    const { dir, name } = split(path);
    const d = await this.dir(dir, false);
    if (!d) return null;
    try {
      return await d.getFileHandle(name);
    } catch (e) {
      if (missing(e)) return null;
      throw e;
    }
  }

  async read(path: string) {
    const f = await this.file(path);
    return f ? f.getFile() : null;
  }

  async write(path: string, data: Blob) {
    const { dir, name } = split(path);
    const d = await this.dir(dir, true);
    if (!d) throw new Error(`OPFS: ${dir} can't be made`);
    const handle = await d.getFileHandle(name, { create: true });
    const before = (await handle.getFile()).size;
    const out = await handle.createWritable();
    try {
      await out.write(data);
      await out.close();
    } catch (e) {
      await out.abort(e).catch(() => {});
      throw e;
    }
    return data.size - before;
  }

  async remove(path: string) {
    const f = await this.file(path);
    if (!f) return 0;
    const size = (await f.getFile()).size;
    const { dir, name } = split(path);
    await (await this.dir(dir, false))?.removeEntry(name);
    return size;
  }

  async removeDir(path: string) {
    const { dir, name } = split(path);
    const d = await this.dir(dir, false);
    try {
      await d?.removeEntry(name, { recursive: true });
    } catch (e) {
      if (!missing(e)) throw e;
    }
  }

  async list(path: string) {
    const d = await this.dir(path, false);
    const files: string[] = [],
      dirs: string[] = [];
    if (d) for await (const [name, h] of d.entries()) (h.kind === 'file' ? files : dirs).push(name);
    return { files: files.sort(), dirs: dirs.sort() };
  }

  async size(path: string): Promise<number> {
    const d = await this.dir(path, false);
    return d ? sizeOf(d) : 0;
  }
}

async function sizeOf(d: OpfsDir): Promise<number> {
  let n = 0;
  for await (const [, h] of d.entries()) n += h.kind === 'file' ? (await h.getFile()).size : await sizeOf(h);
  return n;
}
