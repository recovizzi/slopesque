// size-exception: the one BookStore, one short method per operation of its interface over the files and the index.
// The books of one server and account over a tree of files and an index (store.ts): the one `BookStore`, whatever
// keeps the files (index.ts picks the tree). Each book's writes run one after the other (a queue per book); a book is
// written only where it is open with its lock, or under a lock taken for the action (rename, duplicate, delete), so a
// second panel never writes a book the first has open.
import {
  assetPath,
  BOOK_FILE,
  copyOfBook,
  newUlid,
  pagePath,
  slugFromTitle,
  thumbPath,
  type Book,
  type BookWithPages,
  type Page,
} from '@slopesque/book';
import { byEdit, rebuildIndex, reconcileIndex, type BookIndex } from './book-index';
import { BookFiles, copyBook, repairPages } from './files';
import { sha256 } from './hash';
import { BookGate, type BookLocks, type Held } from './lock';
import { TreeRenders } from './render-cache';
import { exportMph, importMph } from './mph-zip';
import {
  StorageError,
  type BookStore,
  type OpenedBook,
  type ReadPage,
  type Reshape,
  type StoreKind,
  type VersionOrigin,
} from './store';
import { sweepBook } from './sweep';
import { readVersion, removeVersion, restoreVersion, saveVersion, versionCover, versionsOf } from './versions';
import type { FileTree } from './tree';

export class TreeBooks implements BookStore {
  readonly files: BookFiles;
  readonly renders: TreeRenders;
  private readonly held = new Map<string, Held>();
  private readonly gate: BookGate;

  constructor(
    readonly kind: StoreKind,
    tree: FileTree,
    private readonly index: BookIndex,
    locks: BookLocks,
    /** The lock names' start: the scope (one server and account). */
    scope: string,
    private readonly now: () => number = () => Date.now(),
  ) {
    this.files = new BookFiles(tree);
    this.gate = new BookGate(locks, scope);
    this.renders = new TreeRenders(this.files, this.held, this.gate);
  }

  private writable(id: string): Held {
    const h = this.held.get(id);
    if (!h) throw new StorageError('gone');
    if (!h.release) throw new StorageError('locked');
    return h;
  }

  /** `work` with the book's lock: its own when it is open here (read only: locked), else one taken for it. */
  private locked<T>(id: string, work: () => Promise<T>): Promise<T> {
    const h = this.held.get(id);
    if (h && !h.release) return Promise.reject(new StorageError('locked'));
    return h ? this.gate.serial(id, work) : this.gate.locked(id, work);
  }

  async list() {
    if (!(await this.index.built())) return this.rebuild();
    return (await this.index.all()).sort(byEdit);
  }

  rebuild() {
    return rebuildIndex(this.files, this.index, this.now());
  }
  reconcile() {
    return reconcileIndex(this.files, this.index, this.now());
  }

  /** The book's summary made from its skeleton and put in the index. */
  private async indexed(id: string, book: Book, bytes?: number) {
    const meta = await this.files.meta(id, book, this.now(), bytes);
    await this.index.put(meta);
    return meta;
  }

  async create({ book, pages }: BookWithPages) {
    if ((await this.files.readBook(book.id)) !== null) throw new StorageError('exists');
    for (const p of pages) await this.files.writeJson(book.id, pagePath(p.id), p);
    await this.files.writeJson(book.id, BOOK_FILE, book);
    return this.indexed(book.id, book);
  }

  async open(id: string): Promise<OpenedBook> {
    const loaded = await this.files.readBook(id);
    if (!loaded) return { ok: false, issues: [`${id}: no such book`] };
    if (!loaded.ok) return loaded;
    this.held.get(id)?.release?.();
    const release = await this.gate.take(id);
    const book = loaded.value;
    const h: Held = { book, bytes: 0, release, assets: null, fresh: new Set() };
    this.held.set(id, h);
    const repaired = release ? await this.gate.serial(id, () => repairPages(this.files, id, book, this.now())) : [];
    h.bytes = await this.files.tree.size(this.files.path(id));
    return { ok: true, book, thumbs: await this.files.thumbs(id, book), writable: !!release, repaired };
  }

  close(id: string) {
    this.held.get(id)?.release?.();
    this.held.delete(id);
  }
  /** The book's skeleton: the one open here, else its file's (null when it does not read back). */
  private async skeleton(id: string): Promise<Book | null> {
    const h = this.held.get(id);
    if (h) return h.book;
    const b = await this.files.readBook(id);
    return b?.ok ? b.value : null;
  }

  async readPage(id: string, pageId: string): Promise<ReadPage> {
    const skeleton = await this.skeleton(id);
    return skeleton ? this.files.page(id, pageId, skeleton) : { ok: false, issues: [`${id}: no such book`] };
  }

  writePage(id: string, page: Page) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      h.bytes += await this.files.writeJson(id, pagePath(page.id), page);
    });
  }

  removePage(id: string, pageId: string) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      if (h.book.pages.some(p => p.id === pageId)) return;
      h.bytes -= await this.files.tree.remove(this.files.path(id, pagePath(pageId)));
    });
  }

  writeBook(id: string, book: Book) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      h.bytes += await this.files.writeJson(id, BOOK_FILE, book);
      h.book = book;
      return this.indexed(id, book, h.bytes);
    });
  }

  putAsset(id: string, blob: Blob) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const assetId = await sha256(blob);
      h.assets ??= await this.files.assets(id);
      h.fresh.add(assetId);
      if (h.assets.has(assetId)) return assetId;
      const path = assetPath(assetId, blob.type);
      h.bytes += await this.files.tree.write(this.files.path(id, path), blob);
      h.assets.set(assetId, path.slice(path.indexOf('/') + 1));
      return assetId;
    });
  }

  async asset(id: string, assetId: string) {
    const h = this.held.get(id);
    const names = h?.assets ?? (await this.files.assets(id));
    if (h) h.assets = names;
    const name = names.get(assetId);
    return name ? this.files.asset(id, name) : null;
  }

  putThumb(id: string, pageId: string, hash: string, blob: Blob) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const path = thumbPath(pageId, hash);
      h.bytes += await this.files.tree.write(this.files.path(id, path), blob);
      h.bytes -= await this.files.dropThumbs(id, pageId, path.slice(path.indexOf('/') + 1));
    });
  }

  async thumbs(id: string) {
    const book = await this.skeleton(id);
    return book ? this.files.thumbs(id, book) : new Map<string, Blob>();
  }

  /** The book's weight counted again from its files, its summary updated. */
  private async recount(id: string, h: Held) {
    h.bytes = await this.files.tree.size(this.files.path(id));
    await this.indexed(id, h.book, h.bytes);
  }

  versions(id: string) {
    return versionsOf(this.files, id);
  }
  versionCover(id: string, versionId: string) {
    return versionCover(this.files, id, versionId);
  }
  readVersion(id: string, versionId: string) {
    return readVersion(this.files, id, versionId);
  }

  saveVersion(id: string, v: { name: string; origin: VersionOrigin }) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const r = await saveVersion(this.files, id, { ...v, at: new Date(this.now()).toISOString() });
      h.bytes += r.bytes;
      return r.version;
    });
  }

  restore(id: string, versionId: string) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const book = await restoreVersion(this.files, id, versionId, h.book, new Date(this.now()));
      h.book = book;
      await this.recount(id, h);
      return book;
    });
  }

  removeVersion(id: string, versionId: string) {
    return this.gate.serial(id, async () => {
      this.writable(id);
      await removeVersion(this.files, id, versionId);
    });
  }

  sweep(id: string) {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const freed = await sweepBook(this.files, id, h.book, h.fresh);
      h.assets = null;
      await this.recount(id, h);
      return freed;
    });
  }

  /** The skeleton changed outside the editor (its lock taken when it is not open here), its summary updated. */
  private amend(id: string, change: (b: Book) => Book) {
    return this.locked(id, async () => {
      const book = change(await this.mustRead(id));
      await this.files.writeJson(id, BOOK_FILE, book);
      const h = this.held.get(id);
      if (h) h.book = book;
      return this.indexed(id, book, h?.bytes);
    });
  }

  rename(id: string, title: string) {
    return this.amend(id, b => ({
      ...b,
      title,
      slug: b.slug === slugFromTitle(b.title) ? slugFromTitle(title) : b.slug,
      updatedAt: new Date(this.now()).toISOString(),
    }));
  }
  backedUp(id: string) {
    return this.amend(id, b => ({ ...b, backup: { lastAt: new Date(this.now()).toISOString() } }));
  }
  setPublish(id: string, publish: Book['publish']) {
    return this.amend(id, b => ({ ...b, publish }));
  }

  private async mustRead(id: string): Promise<Book> {
    const b = await this.skeleton(id);
    if (!b) throw new StorageError((await this.files.readBook(id)) ? 'broken' : 'gone');
    return b;
  }

  duplicate(id: string, o: { title: string; reshape?: Reshape }) {
    return this.gate.serial(id, async () => {
      const from = await this.mustRead(id);
      const book = o.reshape ? o.reshape.book(from) : from;
      const copy = copyOfBook(book, { id: newUlid(this.now()), now: new Date(this.now()), title: o.title });
      await copyBook(this.files, from, copy, pageId => this.readPage(id, pageId), o.reshape);
      return this.indexed(copy.id, copy);
    });
  }

  remove(id: string) {
    return this.locked(id, async () => {
      await this.files.tree.removeDir(this.files.path(id));
      await this.index.remove(id);
      this.close(id);
    });
  }

  exportMph(id: string) {
    return this.gate.serial(id, async () => exportMph(this.files, id, await this.mustRead(id)));
  }

  async importMph(file: Blob) {
    const meta = await importMph(this.files, file, newUlid(this.now()), new Date(this.now()));
    await this.index.put(meta);
    return meta;
  }

  async bytes(id?: string) {
    if (id !== undefined) {
      const h = this.held.get(id);
      return h ? h.bytes : ((await this.index.all()).find(m => m.id === id)?.bytes ?? 0);
    }
    return (await this.index.all()).reduce((n, m) => n + m.bytes, 0);
  }
}
