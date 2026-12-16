// A book's files and the downloads made of them (spec T-170…T-176, F-142, F-179; TESTS.md X-H1, X-H5, X-H8, X-S1):
// the manifest naming each texture and sound by its SHA-256, valid, its build hash the same for the same book; the
// single file holding everything in `data:` addresses, nothing loaded from elsewhere; the site archive's relative
// paths; the EPUB's pictures from the pipeline, their size read from the files. The pages are rendered by a stand-in.
import { BookManifestSchema, manifestFiles, type Sound } from '@slopesque/book';
import { drawnBook, perfectBook, softBook } from '@slopesque/book/fixtures';
import { unzipSync } from 'fflate';
import { describe, expect, it, vi } from 'vitest';
import { BookRenders, type Rasterizer } from '../render';
import { MemoryBooks, sha256 } from '../storage';
import { buildBook, BuildError } from './build';
import { singleHtml, siteArchive } from './html';
import { makeEpubFile, type OutputContext } from './outputs';
import { flatJpeg, silentMp3 } from './test-support';

const READER = { code: 'window.reader=1;/*</script>*/', css: '.mph{}', hash: 'feedc0de' };
vi.mock('./reader-files', () => ({ readerFiles: async () => READER }));

/** Each picture says what it is; an EPUB's is a JPEG of its size. */
const raster: Rasterizer = {
  still: async (doc, _blobs, spec) => {
    if (spec.type === 'image/jpeg') {
      const k = (spec.maxSide ?? 1) / Math.max(spec.box.w, spec.box.h);
      return new Blob([new Uint8Array(flatJpeg(Math.round(spec.box.w * k), Math.round(spec.box.h * k)))], {
        type: spec.type,
      });
    }
    return new Blob([`${spec.target}:${doc.canvas.width}:${doc.layers.length}`], { type: spec.type });
  },
  release: () => {},
};

let n = 0;
async function opened() {
  const store = MemoryBooks.open(`test-build-${++n}`);
  const made = drawnBook('square', 4);
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  const assetId = await store.putAsset(made.book.id, new Blob([new Uint8Array(silentMp3())], { type: 'audio/mpeg' }));
  const forest: Sound = {
    id: '01JF00000000000000000SOUND',
    name: 'Forêt',
    assetId,
    kind: 'ambiance',
    durationS: 1,
    bytes: 15_846,
    quality: 'light',
    volume: 0.8,
  };
  const cue = { pageId: made.book.pages[1].id, ambianceSoundId: forest.id, silence: false, effectSoundId: null };
  const book = { ...o.book, sound: { ...o.book.sound, sounds: [forest], cues: [cue] } };
  await store.writeBook(made.book.id, book);
  const renders = new BookRenders(store, made.book.id, book, raster);
  const ctx: OutputContext = {
    renders,
    sound: id => store.asset(made.book.id, id),
    extensionVersion: '0.2.0',
    now: new Date('2026-12-14T10:00:00.000Z'),
  };
  return { store, renders, ctx };
}

const job = (ctx: OutputContext, more: Partial<Parameters<typeof buildBook>[0]> = {}) => ({
  ...ctx,
  readerHash: READER.hash,
  ...more,
});

describe("a book's files", () => {
  it('names each texture and sound by its SHA-256, in a valid manifest (T-172, T-193)', async () => {
    const { renders, ctx } = await opened();
    const progress = vi.fn();
    const built = await buildBook(job(ctx, { progress }));
    expect(BookManifestSchema.safeParse(built.manifest).success).toBe(true);
    const book = renders.book;
    expect(built.manifest.textures.pages).toHaveLength(book.pages.length);
    expect(built.manifest.textures.endpapers).toHaveLength(1);
    for (const f of manifestFiles(built.manifest)) {
      const file = built.files.get(f.ref);
      expect(file?.kind).toBe(f.kind);
      expect(await sha256(file!.blob)).toBe(f.ref);
    }
    expect(built.manifest.sound?.cues).toEqual([
      { pageIndex: 1, ambiance: expect.any(String), silence: false, effect: null },
    ]);
    expect(built.bytes).toBe([...built.files.values()].reduce((a, f) => a + f.blob.size, 0));
    expect(progress).toHaveBeenLastCalledWith(book.pages.length + 3, book.pages.length + 3);
    expect(built.manifest.presentation).toEqual(book.presentation);
    expect(built.manifest.build).toMatchObject({ extensionVersion: '0.2.0', date: '2026-12-14T10:00:00.000Z' });
  });

  it('a soft book’s: its binding, no board; a spine only perfect bound; its covers a page’s texture (D-17, R2B-02)', async () => {
    for (const made of [softBook(), perfectBook(8)]) {
      const store = MemoryBooks.open(`test-build-${++n}`);
      await store.create(made);
      const renders = new BookRenders(store, made.book.id, made.book, raster);
      const progress = vi.fn();
      const built = await buildBook({
        renders,
        sound: async () => null,
        extensionVersion: '0.2.0',
        now: new Date('2026-12-14T10:00:00.000Z'),
        readerHash: READER.hash,
        progress,
      });
      const m = built.manifest;
      const perfect = made.book.binding.kind === 'perfectbound';
      expect(m).toMatchObject({ manifestVersion: 2, binding: made.book.binding, cover: null });
      expect(m.textures.spine === null).toBe(!perfect);
      expect(m.textures.pages[0]).toMatchObject({ w: m.textures.pages[1].w, h: m.textures.pages[1].h });
      // the garde's texture: its finished page, the ratio of a page
      expect(m.textures.endpapers[0]).toMatchObject({ w: m.textures.pages[1].w, h: m.textures.pages[1].h });
      const things = made.book.pages.length + (perfect ? 2 : 1);
      expect(progress).toHaveBeenLastCalledWith(things, things);
    }
  });

  it('gives the same build hash the next day; a changed page or another reader changes it (T-174, X-H8)', async () => {
    const { renders, ctx } = await opened();
    const a = await buildBook(job(ctx));
    const b = await buildBook(job(ctx, { now: new Date('2026-12-15T09:00:00.000Z') }));
    expect(b.manifest.build.hash).toBe(a.manifest.build.hash);
    expect(b.manifest.build.date).not.toBe(a.manifest.build.date);
    expect((await buildBook(job(ctx, { readerHash: 'other' }))).manifest.build.hash).not.toBe(a.manifest.build.hash);
    const page = (await renders.page(renders.book.pages[2].id))!;
    renders.edited({ ...page, draw: { ...page.draw, layers: [] } });
    expect((await buildBook(job(ctx))).manifest.build.hash).not.toBe(a.manifest.build.hash);
  });

  it('takes the HD textures when asked', async () => {
    const { ctx } = await opened();
    const built = await buildBook(job(ctx, { quality: 'hd' }));
    const texts = await Promise.all([...built.files.values()].map(f => f.blob.text()));
    expect(texts.some(t => t.startsWith('screen-hd:'))).toBe(true);
    expect(texts.some(t => t.startsWith('screen:'))).toBe(false);
  });

  it('stops when asked, and says a missing sound', async () => {
    const { store, ctx } = await opened();
    const stop = new AbortController();
    const made = buildBook(job(ctx, { signal: stop.signal, progress: () => stop.abort() }));
    await expect(made).rejects.toMatchObject({ name: 'AbortError' });
    const missing = buildBook(job({ ...ctx, sound: async () => null }));
    await expect(missing).rejects.toThrow(new BuildError('Le son « Forêt » manque.'));
    void store;
  });
});

const html = async (b: Blob) => b.text();
const manifestOf = (page: string) =>
  JSON.parse(/<script type="application\/json" id="mph-manifest">([\s\S]*?)<\/script>/.exec(page)![1]!);

describe('the single file (X-H1, X-H5)', () => {
  it('holds the reader, the manifest and every file in `data:` addresses; nothing loaded from elsewhere', async () => {
    const { ctx } = await opened();
    const built = await buildBook(job(ctx));
    const { blob, name } = await singleHtml(built, READER, 'data:image/webp;base64,AAAA');
    expect(name).toBe(`${built.book.slug}.html`);
    const page = await html(blob);
    expect(page).not.toMatch(/<script[^>]* src=|<link[^>]* href="(?!data:)|<img |type="module"/);
    expect(page).toContain('window.reader=1;/*<\\/script>*/');
    expect(page).toContain('<link rel="icon" href="data:image/webp;base64,AAAA">');
    const m = manifestOf(page);
    expect(m.build).toEqual(built.manifest.build);
    for (const f of manifestFiles(m))
      expect(f.ref).toMatch(f.kind === 'audio' ? /^data:audio\/mpeg;base64,/ : /^data:image\/webp;base64,/);
    expect(atob(m.textures.spine.full.split(',')[1])).toMatch(/^screen:/);
  });
});

describe('the site archive (X-S1)', () => {
  it('holds index.html, the reader, the manifest and the files at relative paths', async () => {
    const { ctx } = await opened();
    const built = await buildBook(job(ctx));
    const { blob, name } = await siteArchive(built, READER);
    expect(name).toBe(`${built.book.slug}-site.zip`);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const text = (p: string) => new TextDecoder().decode(files[p]);
    const index = text('index.html');
    expect(index).toContain('<script src="reader-feedc0de.js" defer></script>');
    expect(index).toContain('href="reader-feedc0de.css"');
    expect(text('reader-feedc0de.js')).toBe(READER.code);
    const m = JSON.parse(text('manifest.json'));
    const refs = manifestFiles(m).map(f => f.ref);
    for (const r of refs) {
      expect(r).toMatch(/^(textures\/[0-9a-f]{64}\.webp|sounds\/[0-9a-f]{64}\.mp3)$/);
      expect(files[r]).toBeDefined();
    }
    expect(Object.keys(files).every(p => !p.startsWith('/') && !p.includes('..'))).toBe(true);
  });
});

describe('the EPUB from the pipeline', () => {
  it('takes each page in JPEG at the size asked, its size read from the file', async () => {
    const { ctx } = await opened();
    const { blob, name } = await makeEpubFile(ctx, 1600);
    expect(name).toMatch(/\.epub$/);
    const files = unzipSync(new Uint8Array(await blob.arrayBuffer()));
    const xhtml = Object.keys(files).filter(p => p.endsWith('.xhtml') && !p.endsWith('nav.xhtml'));
    expect(xhtml.length).toBeGreaterThan(2);
    const viewport = new TextDecoder().decode(files[xhtml[0]!]).match(/width=(\d+), height=(\d+)/);
    expect(Math.max(Number(viewport![1]), Number(viewport![2]))).toBe(1600);
    expect(Object.keys(files).some(p => p.endsWith('.mp3'))).toBe(true);
  });
});
