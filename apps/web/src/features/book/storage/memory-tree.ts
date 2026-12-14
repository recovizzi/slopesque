// The files kept in memory only, for the panel's life: when IndexedDB is missing or refused (a private window of
// Firefox). Said by the app (MEMORY_ONLY): nothing survives the panel.
import { listOf, parts, under, type FileTree } from './tree';

export class MemoryTree implements FileTree {
  private readonly files = new Map<string, Blob>();

  read(path: string) {
    return Promise.resolve(this.files.get(parts(path).join('/')) ?? null);
  }

  write(path: string, data: Blob) {
    const key = parts(path).join('/');
    const before = this.files.get(key)?.size ?? 0;
    this.files.set(key, data);
    return Promise.resolve(data.size - before);
  }

  remove(path: string) {
    const key = parts(path).join('/');
    const before = this.files.get(key)?.size ?? 0;
    this.files.delete(key);
    return Promise.resolve(before);
  }

  removeDir(path: string) {
    const dir = parts(path).join('/');
    for (const k of [...this.files.keys()]) if (under(k, dir)) this.files.delete(k);
    return Promise.resolve();
  }

  list(path: string) {
    return Promise.resolve(listOf(this.files.keys(), parts(path).join('/')));
  }

  size(path: string) {
    const dir = parts(path).join('/');
    let n = 0;
    for (const [k, b] of this.files) if (under(k, dir)) n += b.size;
    return Promise.resolve(n);
  }
}
