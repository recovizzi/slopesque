// The pictures of one open book (openspec add-book-app design.md § 7, spec § 8, F-102, T-150, T-156): what each page,
// the spine and the endpapers look like for each target, from the render cache — in memory, then the book's
// `render-cache/` — or rendered off screen, one at a time (queue.ts). The studio tells it the pages being edited (their
// newest content, and the pictures they bring not yet stored): half a second after the last change, the page is
// rendered again, small first then in full, and the listeners told (the 3D preview takes the new picture). The front
// cover's colour changes the automatic spine and endpapers: they are told too.
import {
  drawingHash,
  endpaperDocument,
  endpaperRenderSpec,
  pageRenderSpec,
  placeOf,
  renderKey,
  spineDocument,
  spineSizePx,
  wholeRenderSpec,
  type Book,
  type DrawAsset,
  type DrawDocument,
  type Page,
  type RenderSpec,
  type RenderTarget,
} from '@slopesque/book';
import { referencedBlobs } from '@slopesque/draw';
import type { BookStore } from '../storage';
import { declareBookFonts } from './fonts';
import { MemoryRenders } from './memory';
import { Dropped, PRIORITY, RenderQueue } from './queue';
import { fabricRasterizer, type Rasterizer } from './raster';

/** What is rendered besides the pages (a page is named by its id). */
export const SPINE = 'spine';
export const ENDPAPER = 'endpaper';

/** The quiet time after a change before the page is rendered again (F-102). */
export const EDIT_DEBOUNCE_MS = 500;

/** The quiet time after the last render before the renderer's caches are let go: one export's pictures, asked one
 *  after the other, share them. */
export const IDLE_RELEASE_MS = 2000;

export type RenderStore = Pick<BookStore, 'readPage' | 'asset' | 'renders'>;

/** The 3D book's texture target of a book: 2048 px, or 3072 when it is shown in HD. */
export const screenTarget = (book: Pick<Book, 'presentation'>): RenderTarget =>
  book.presentation.textureQuality === 'hd' ? 'screen-hd' : 'screen';

export class BookRenders {
  private current: Book;
  private readonly live = new Map<string, Page>();
  private readonly liveBlobs = new Map<string, Blob>();
  private readonly hashes = new WeakMap<DrawDocument, Promise<string>>();
  private readonly memory = new MemoryRenders();
  private readonly queue: RenderQueue;
  /** The newest key asked for each thing and target: an older one waiting is dropped. */
  private readonly newest = new Map<string, string>();
  /** The pictures being made, by key: asked again meanwhile, the same render. */
  private readonly making = new Map<string, Promise<Blob>>();
  private readonly listeners = new Set<(what: string) => void>();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private releaseTimer: ReturnType<typeof setTimeout> | undefined;
  private endpaper: { assetId: string; image: Promise<DrawAsset | null> } | null = null;
  private disposed = false;

  constructor(
    private readonly store: RenderStore,
    readonly id: string,
    book: Book,
    private readonly raster: Rasterizer = fabricRasterizer(),
  ) {
    this.current = book;
    this.queue = new RenderQueue(() => this.releaseSoon());
  }

  /** The queue is empty: the renderer let go once no render comes within the idle delay. */
  private releaseSoon() {
    clearTimeout(this.releaseTimer);
    this.releaseTimer = setTimeout(() => this.raster.release(), IDLE_RELEASE_MS);
  }

  get book(): Book {
    return this.current;
  }

  /** The book's skeleton changed (its title, spine, endpapers, pages): the spine and the endpapers are told. */
  setBook(book: Book): void {
    if (book === this.current) return;
    this.current = book;
    this.emit(SPINE);
    this.emit(ENDPAPER);
  }

  /** Told each time the picture of a page (its id), the spine or the endpapers changed. */
  on(listener: (what: string) => void): () => void {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  }

  private emit(what: string) {
    for (const l of this.listeners) l(what);
  }

  /** A page being edited: its newest content (and the pictures it brings, not stored yet); rendered again, small then
   *  in full, half a second after its last change. */
  edited(page: Page, blobs?: ReadonlyMap<string, Blob>): void {
    if (this.disposed) return;
    this.live.set(page.id, page);
    blobs?.forEach((b, k) => this.liveBlobs.set(k, b));
    clearTimeout(this.timers.get(page.id));
    this.timers.set(
      page.id,
      setTimeout(() => void this.refresh(page.id), EDIT_DEBOUNCE_MS),
    );
  }

  private async refresh(pageId: string) {
    this.timers.delete(pageId);
    const low = await this.picture(pageId, 'screen-low', PRIORITY.edited).catch(() => null);
    if (!low || this.disposed) return;
    this.emit(pageId);
    if (this.current.pages[0]?.id === pageId) {
      this.emit(SPINE);
      this.emit(ENDPAPER);
    }
    await this.picture(pageId, screenTarget(this.current), PRIORITY.edited).catch(() => null);
  }

  /** The drawing of a page (its newest content), of the spine or of the endpapers; null when there is none. */
  async drawing(what: string): Promise<DrawDocument | null> {
    if (what === SPINE) return spineDocument(this.current, await this.coverBackground());
    if (what === ENDPAPER)
      return endpaperDocument(this.current, await this.coverBackground(), await this.endpaperImage());
    return (await this.page(what))?.draw ?? null;
  }

  /** A page as it is now (being edited, else as stored); null when it cannot be read. */
  async page(pageId: string): Promise<Page | null> {
    const live = this.live.get(pageId);
    if (live) return live;
    const r = await this.store.readPage(this.id, pageId);
    return r.ok ? r.page : null;
  }

  /** The front cover's background (`#rrggbbaa`; null: none, white paper). */
  private async coverBackground(): Promise<string | null> {
    const cover = this.current.pages[0];
    const page = cover ? await this.page(cover.id) : null;
    return page?.draw.canvas.background ?? null;
  }

  /** The endpapers' picture's record, read once (its size from the picture itself). */
  private endpaperImage(): Promise<DrawAsset | null> {
    const e = this.current.endpapers;
    if (e.mode !== 'image') return Promise.resolve(null);
    if (this.endpaper?.assetId !== e.assetId) {
      const image = this.blob(e.assetId).then(async blob => {
        if (!blob) return null;
        const bitmap = await createImageBitmap(blob);
        const asset = { mime: blob.type || 'image/png', w: bitmap.width, h: bitmap.height, bytes: blob.size };
        bitmap.close();
        return asset;
      });
      this.endpaper = { assetId: e.assetId, image: image.catch(() => null) };
    }
    return this.endpaper.image;
  }

  /** What `target` renders of a page, the spine or the endpapers; null when the book has no such page. */
  spec(what: string, target: RenderTarget): RenderSpec | null {
    const b = this.current;
    if (what === SPINE) return wholeRenderSpec(spineSizePx(b), target);
    if (what === ENDPAPER) return endpaperRenderSpec(b, target);
    const index = b.pages.findIndex(p => p.id === what);
    if (index < 0) return null;
    return pageRenderSpec(
      b.format,
      b,
      placeOf(
        b.pages.map(p => p.role),
        index,
      ),
      target,
    );
  }

  private hash(doc: DrawDocument): Promise<string> {
    let h = this.hashes.get(doc);
    if (!h) this.hashes.set(doc, (h = drawingHash(doc)));
    return h;
  }

  /** The cache's reference of a thing's picture for `target` now; null when there is no such thing. */
  private async ref(what: string, target: RenderTarget) {
    const [doc, spec] = [await this.drawing(what), this.spec(what, target)];
    if (!doc || !spec) return null;
    const key = await renderKey(await this.hash(doc), spec, this.current.customFonts);
    return { doc, spec, ref: { what, target, key, type: spec.type } };
  }

  /** The picture already made for the thing's content now (in memory or on the device); null when there is none. */
  async cached(what: string, target: RenderTarget): Promise<Blob | null> {
    const r = await this.ref(what, target);
    return r ? this.kept(r) : null;
  }

  private async kept(r: NonNullable<Awaited<ReturnType<BookRenders['ref']>>>): Promise<Blob | null> {
    const mem = this.memory.get(r.ref.key);
    if (mem) return mem;
    const kept = await this.store.renders.read(this.id, r.ref).catch(() => null);
    if (kept) this.memory.put(r.ref.key, kept);
    return kept;
  }

  /** The picture of a page, the spine or the endpapers for `target`: from the cache, else rendered when its turn
   *  comes (`priority`: queue.ts); null when there is no such thing. */
  async picture(what: string, target: RenderTarget, priority: number = PRIORITY.far): Promise<Blob | null> {
    if (this.disposed) return null;
    const r = await this.ref(what, target);
    if (!r) return null;
    const cached = await this.kept(r);
    if (cached) return cached;
    const slot = `${what}|${target}`;
    const older = this.newest.get(slot);
    if (older && older !== r.ref.key) this.queue.drop(older);
    this.newest.set(slot, r.ref.key);
    let made = this.making.get(r.ref.key);
    if (!made) {
      made = this.queue
        .add(r.ref.key, priority, () => this.render(r.doc, r.spec))
        .then(blob => {
          if (this.disposed) return blob;
          this.memory.put(r.ref.key, blob);
          void this.store.renders.write(this.id, r.ref, blob).catch(() => false);
          return blob;
        })
        .finally(() => this.making.delete(r.ref.key));
      this.making.set(r.ref.key, made);
    } else this.queue.hurry(r.ref.key, priority);
    try {
      return await made;
    } catch (e) {
      // a newer content was asked meanwhile: its picture
      if (e instanceof Dropped && !this.disposed) return this.picture(what, target, priority);
      throw e;
    }
  }

  private async blob(blobId: string): Promise<Blob | null> {
    return this.liveBlobs.get(blobId) ?? (await this.store.asset(this.id, blobId).catch(() => null));
  }

  /** One render: the drawing's pictures read, its fonts declared, drawn; the pictures let go after it. */
  private async render(doc: DrawDocument, spec: RenderSpec): Promise<Blob> {
    clearTimeout(this.releaseTimer);
    const blobs = new Map<string, Blob>();
    for (const blobId of referencedBlobs(doc)) {
      const b = await this.blob(blobId);
      if (b) blobs.set(blobId, b);
    }
    if (this.current.customFonts.length) await declareBookFonts(this.store, this.id, this.current);
    return this.raster.still(doc, blobs, spec);
  }

  /** Every render waiting dropped, the timers stopped, the pictures in memory and the renderer let go. */
  dispose(): void {
    this.disposed = true;
    for (const t of this.timers.values()) clearTimeout(t);
    this.timers.clear();
    clearTimeout(this.releaseTimer);
    this.live.clear();
    this.liveBlobs.clear();
    this.queue.close();
    this.listeners.clear();
    this.memory.clear();
    this.raster.release();
  }
}
