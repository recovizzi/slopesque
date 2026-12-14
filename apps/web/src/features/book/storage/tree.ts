// The files of the books of one server and account, by path (`projects/<id>/book.json`…: openspec add-book-app,
// book-storage): the one thing the three stores differ by. The OPFS (opfs-tree.ts), the same paths as keys of
// IndexedDB when the OPFS is missing (idb-tree.ts), the memory when IndexedDB is missing too (memory-tree.ts). A file is
// written whole or not at all: its old content stays readable until the new one is complete.

export interface FileTree {
  /** The file's content, or null when there is none. */
  read(path: string): Promise<Blob | null>;
  /** The file written whole (made with its folders); the change in bytes it makes. */
  write(path: string, data: Blob): Promise<number>;
  /** The file removed; the bytes freed (0 when there was none). */
  remove(path: string): Promise<number>;
  /** The folder removed with everything under it (nothing when there is none). */
  removeDir(path: string): Promise<void>;
  /** The files and the folders right in this folder, by name (none when there is no folder). */
  list(path: string): Promise<{ files: string[]; dirs: string[] }>;
  /** The bytes of everything under this folder. */
  size(path: string): Promise<number>;
}

/** A path's parts (`a/b/c.json` → a, b, c.json). */
export const parts = (path: string): string[] => path.split('/').filter(p => p !== '' && p !== '.');

/** The folder of a path and its name. */
export function split(path: string): { dir: string; name: string } {
  const p = parts(path);
  return { dir: p.slice(0, -1).join('/'), name: p.at(-1) ?? '' };
}

export const join = (...segments: string[]): string => segments.flatMap(parts).join('/');

/** `path` is under `dir` (or is it). */
export const under = (path: string, dir: string): boolean => dir === '' || path === dir || path.startsWith(`${dir}/`);

/** What `path` is in `dir`: a file right in it, or the name of the folder of it right in it; null when not in it. */
export function childOf(path: string, dir: string): { file: string } | { dir: string } | null {
  if (!under(path, dir) || path === dir) return null;
  const rest = parts(dir === '' ? path : path.slice(dir.length + 1));
  return rest.length === 1 ? { file: rest[0] } : { dir: rest[0] };
}

/** The files and folders right in `dir`, from every path kept (the trees that keep flat paths: IndexedDB, memory). */
export function listOf(paths: Iterable<string>, dir: string): { files: string[]; dirs: string[] } {
  const files = new Set<string>(),
    dirs = new Set<string>();
  for (const p of paths) {
    const c = childOf(p, dir);
    if (c && 'file' in c) files.add(c.file);
    else if (c) dirs.add(c.dir);
  }
  return { files: [...files].sort(), dirs: [...dirs].sort() };
}
