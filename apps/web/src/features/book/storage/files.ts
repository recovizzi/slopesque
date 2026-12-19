// A book's files in a tree (store.ts): its folder `projects/<id>/`, its skeleton and pages as JSON, its assets by
// fingerprint, its thumbnails. Every JSON read is unknown until the model checks it (loadBook, loadPage).
import {
  assetName,
  blankPage,
  BOOK_FILE,
  loadBook,
  loadPage,
  pageName,
  pagePath,
  PAGES_DIR,
  reconcilePages,
  thumbName,
  thumbPath,
  THUMBS_DIR,
  typeOf,
  ASSETS_DIR,
  type Book,
  type Loaded,
} from '@slopesque/book';
import { projectMeta, type ProjectMeta } from './meta';
import { StorageError, type ReadPage, type Reshape } from './store';
import { join, type FileTree } from './tree';

export const PROJECTS = 'projects';
/** A file whose text is no JSON: any schema refuses it. */
export const BROKEN = Object.freeze({ broken: true });

export const jsonBlob = (x: unknown): Blob => new Blob([JSON.stringify(x)], { type: 'application/json' });

export class BookFiles {
  constructor(readonly tree: FileTree) {}

  /** A path in the book's folder (`''`: the folder). */
  path(id: string, rel = ''): string {
    return join(PROJECTS, id, rel);
  }

  /** A JSON file read back: undefined when there is none, BROKEN when it is no JSON. */
  async json(path: string): Promise<unknown> {
    const blob = await this.tree.read(path);
    if (!blob) return undefined;
    try {
      return JSON.parse(await blob.text()) as unknown;
    } catch {
      return BROKEN;
    }
  }

  /** `work` that makes a new book's folder; the folder removed when it fails, so no half-written book stays. */
  async writeNew<T>(id: string, work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (e) {
      await this.tree.removeDir(this.path(id)).catch(() => {});
      throw e;
    }
  }

  writeJson(id: string, rel: string, x: unknown): Promise<number> {
    return this.tree.write(this.path(id, rel), jsonBlob(x));
  }

  /** The book's skeleton, checked by the model; null when the folder has none. */
  async readBook(id: string): Promise<Loaded<Book> | null> {
    const raw = await this.json(this.path(id, BOOK_FILE));
    return raw === undefined ? null : loadBook(raw);
  }

  /** A page's file, checked by the model against its book's skeleton. */
  async page(id: string, pageId: string, skeleton: Book): Promise<ReadPage> {
    const raw = await this.json(this.path(id, pagePath(pageId)));
    if (raw === undefined) return { ok: false, issues: [`${pagePath(pageId)}: missing`] };
    const r = loadPage(raw, skeleton);
    return r.ok ? { ok: true, page: r.value } : r;
  }

  /** An asset's file (its name in `assets/`), typed by its extension (the OPFS gives its files no type). */
  async asset(id: string, name: string): Promise<Blob | null> {
    const blob = await this.tree.read(this.path(id, `${ASSETS_DIR}/${name}`));
    return blob && !blob.type ? new Blob([blob], { type: typeOf(name.slice(name.lastIndexOf('.') + 1)) }) : blob;
  }

  /** The ids of the books that have a folder. */
  async ids(): Promise<string[]> {
    return (await this.tree.list(PROJECTS)).dirs;
  }

  /** The ids of the pages that have a file. */
  async pageIds(id: string): Promise<string[]> {
    return (await this.tree.list(this.path(id, PAGES_DIR))).files.flatMap(n => pageName(n) ?? []);
  }

  /** The book's assets: the name of each one's file, by its id. */
  async assets(id: string): Promise<Map<string, string>> {
    const names = (await this.tree.list(this.path(id, ASSETS_DIR))).files;
    return new Map(
      names.flatMap(n => {
        const a = assetName(n);
        return a ? [[a.id, n] as const] : [];
      }),
    );
  }

  /** The thumbnail of each page that has one for its content (`thumbHash`). */
  async thumbs(id: string, book: Book): Promise<Map<string, Blob>> {
    const names = new Set((await this.tree.list(this.path(id, THUMBS_DIR))).files);
    const out = new Map<string, Blob>();
    for (const ref of book.pages) {
      const file = thumbPath(ref.id, ref.thumbHash);
      if (!names.has(file.slice(THUMBS_DIR.length + 1))) continue;
      const blob = await this.tree.read(this.path(id, file));
      if (blob) out.set(ref.id, blob);
    }
    return out;
  }

  /** The cover's thumbnail (the home's card), if it has one. */
  async coverThumb(id: string, book: Book): Promise<Blob | null> {
    const cover = book.pages[0];
    return cover ? this.tree.read(this.path(id, thumbPath(cover.id, cover.thumbHash))) : null;
  }

  /** The other thumbnails of a page (older contents), removed; the bytes freed. */
  async dropThumbs(id: string, pageId: string, keep: string | null): Promise<number> {
    let freed = 0;
    for (const n of (await this.tree.list(this.path(id, THUMBS_DIR))).files)
      if (thumbName(n)?.pageId === pageId && n !== keep)
        freed += await this.tree.remove(this.path(id, `${THUMBS_DIR}/${n}`));
    return freed;
  }

  /** The book's summary for the index: its weight counted from its files when not given. */
  async meta(id: string, book: Book, now: number, bytes?: number): Promise<ProjectMeta> {
    return projectMeta(book, {
      bytes: bytes ?? (await this.tree.size(this.path(id))),
      thumb: await this.coverThumb(id, book),
      now,
    });
  }
}

/** Invariant 3 of the model, as a book opens: a page without its file made again blank, a file without its page put
 *  aside (`pages/.orphans/`). What was made again, said. */
export async function repairPages(files: BookFiles, id: string, book: Book, now: number): Promise<string[]> {
  const { missing, orphans } = reconcilePages(book, await files.pageIds(id));
  const tree = files.tree,
    said: string[] = [];
  for (const pageId of orphans) {
    const from = files.path(id, pagePath(pageId));
    const blob = await tree.read(from);
    if (blob) await tree.write(files.path(id, `${PAGES_DIR}/.orphans/${pageId}.json`), blob);
    await tree.remove(from);
  }
  for (const pageId of missing) {
    const ref = book.pages.find(p => p.id === pageId);
    if (!ref) continue;
    await files.writeJson(id, pagePath(pageId), blankPage(book.format, book, ref, new Date(now).toISOString()));
    said.push(`La page « ${ref.name} » manquait : elle est vide.`);
  }
  return said;
}

/** The book `from` copied into the folder of `copy` (its skeleton, given): its assets and thumbnails as they are,
 *  each page read back by the model (`reshape`: made again for another format), the skeleton last. */
export async function copyBook(
  files: BookFiles,
  from: Book,
  copy: Book,
  readPage: (pageId: string) => Promise<ReadPage>,
  reshape?: Reshape,
) {
  const tree = files.tree;
  for (const rel of [ASSETS_DIR, THUMBS_DIR])
    for (const n of (await tree.list(files.path(from.id, rel))).files) {
      const blob = await tree.read(files.path(from.id, `${rel}/${n}`));
      if (blob) await tree.write(files.path(copy.id, `${rel}/${n}`), blob);
    }
  for (const ref of from.pages) {
    const r = await readPage(ref.id);
    if (!r.ok) throw new StorageError('broken', `La page « ${ref.name} » ne se lit pas.`);
    await files.writeJson(copy.id, pagePath(ref.id), reshape ? reshape.page(r.page, copy) : r.page);
  }
  await files.writeJson(copy.id, BOOK_FILE, copy);
}
