// The pictures of an open book (spec § 8, F-102, T-150, T-154, T-156): rendered once and kept (memory, then the book's
// render-cache), each target's box, the spine and the endpapers, a page being edited rendered again small then in
// full after half a second, an outdated render dropped, the pages one at a time for an export. The drawing's renderer
// is a stand-in that says what it was asked (the real one is tried by the end-to-end suite).
import { drawnBook, squareBook } from '@slopesque/book/fixtures';
import { pageSurfacePx, SPINE_TEXT_ID, type DrawDocument, type Page, type RenderSpec } from '@slopesque/book';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryBooks } from '../storage';
import { BookRenders, ENDPAPER, SPINE, type Rasterizer } from './index';
import { IDLE_RELEASE_MS } from './renders';
import type { RenderStore } from './renders';

// The fingerprints are made by a cheap string hash: the real ones go through the platform's digest, which the fake
// clock does not drive.
vi.mock('@slopesque/book', async original => {
  const mod = await original<typeof import('@slopesque/book')>();
  const cheap = (text: string) => {
    let h = 7;
    for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
    return (h >>> 0).toString(16).padStart(8, '0').repeat(8);
  };
  return {
    ...mod,
    drawingHash: async (doc: unknown) => cheap(JSON.stringify(doc)),
    renderKey: async (hash: string, spec: unknown, fonts: unknown) => cheap(hash + JSON.stringify([spec, fonts])),
  };
});

interface Asked {
  doc: DrawDocument;
  blobs: ReadonlyMap<string, Blob>;
  spec: RenderSpec;
}

function fakeRaster() {
  const asked: Asked[] = [];
  let released = 0;
  let gate: Promise<void> | null = null;
  const raster: Rasterizer = {
    still: async (doc, blobs, spec) => {
      asked.push({ doc, blobs, spec });
      await gate;
      return new Blob([`${spec.target}:${doc.canvas.background}:${doc.layers.length}`], { type: spec.type });
    },
    release: () => void released++,
  };
  /** The next renders wait until the returned function is called. */
  const hold = () => {
    let open!: () => void;
    gate = new Promise<void>(r => (open = r));
    return () => {
      gate = null;
      open();
    };
  };
  return { raster, asked, released: () => released, hold };
}

let n = 0;
async function opened(made = drawnBook('square', 4)) {
  const store = MemoryBooks.open(`test-render-${++n}`);
  await store.create(made);
  const o = await store.open(made.book.id);
  if (!o.ok) throw new Error('not opened');
  const f = fakeRaster();
  return { store, made, renders: new BookRenders(store, made.book.id, o.book, f.raster), ...f };
}

/** Lets the pending promises and the timers due run (the clock is faked). */
const advance = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const until = (ok: () => boolean) => vi.waitFor(() => expect(ok()).toBe(true), { interval: 1, timeout: 3000 });

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

describe('the pictures of a book', () => {
  it('renders a page once: then from memory, and in another panel’s life from the book’s render cache', async () => {
    const { store, made, renders, asked } = await opened();
    const write = vi.spyOn(store.renders, 'write');
    const id = made.pages[1].id;
    const a = await renders.picture(id, 'screen');
    await Promise.all(write.mock.results.map(r => r.value));
    expect(await a?.text()).toBe('screen:#fff6e8ff:' + made.pages[1].draw.layers.length);
    expect(await renders.picture(id, 'screen')).toBe(a);
    expect(asked).toHaveLength(1);
    const again = new BookRenders(store, made.book.id, made.book, fakeRaster().raster);
    expect(await (await again.cached(id, 'screen'))?.text()).toBe(await a?.text());
    expect(await renders.cached(made.pages[2].id, 'screen')).toBeNull();
  });

  it('each target its box: the cover whole on screen, the page’s cut; a page with no paper drawn on white', async () => {
    const plain = squareBook();
    const { made, renders, asked } = await opened(plain);
    await renders.picture(made.pages[0].id, 'screen');
    const surface = pageSurfacePx(made.book.format, made.book, 'cover-front');
    expect(asked[0].spec.box).toEqual({ x: 0, y: 0, w: surface.w, h: surface.h });
    await renders.picture(made.pages[1].id, 'screen-low');
    expect(asked[1].spec).toMatchObject({ maxSide: 512, type: 'image/webp' });
    expect(asked[1].spec.box.x).toBeGreaterThan(0);
    expect(renders.spec('nope', 'screen')).toBeNull();
    expect(await renders.picture('nope', 'screen')).toBeNull();
  });

  it('the spine and the endpapers: small drawings of the book, in the front cover’s colour', async () => {
    const { renders, asked } = await opened();
    await renders.picture(SPINE, 'screen');
    expect(asked[0].doc.canvas.background).toBe('#8fc8f2ff');
    expect(asked[0].doc.layers[0]).toMatchObject({ kind: 'text', text: 'Pipo le petit nuage · Léa' });
    await renders.picture(ENDPAPER, 'screen');
    expect(asked[1].doc.canvas.background).not.toBe('#8fc8f2ff');
    expect(asked[1].spec.box.w).toBe(asked[1].doc.canvas.width);
  });

  it('a page being edited: rendered again half a second after its last change, small then in full; told', async () => {
    const { made, renders, asked } = await opened();
    const told: string[] = [];
    renders.on(w => told.push(w));
    const page = made.pages[2];
    const edit = (bg: string): Page => ({
      ...page,
      draw: { ...page.draw, canvas: { ...page.draw.canvas, background: bg } },
    });
    renders.edited(edit('#111111ff'));
    await advance(200);
    renders.edited(edit('#222222ff'));
    await advance(300);
    expect(asked).toHaveLength(0); // still within the half second after the last change
    await until(() => asked.length === 2);
    expect(asked.map(a => [a.spec.target, a.doc.canvas.background])).toEqual([
      ['screen-low', '#222222ff'],
      ['screen', '#222222ff'],
    ]);
    expect(told).toEqual([page.id]);
    expect(await (await renders.picture(page.id, 'screen-low'))?.text()).toContain('#222222ff');
  });

  it('the front cover edited: the spine and the endpapers are told too (their colour follows it)', async () => {
    const { made, renders } = await opened();
    const told: string[] = [];
    renders.on(w => told.push(w));
    const cover = made.pages[0];
    renders.edited({ ...cover, draw: { ...cover.draw, canvas: { ...cover.draw.canvas, background: '#aa3300ff' } } });
    await until(() => told.length === 3);
    expect(told).toEqual([cover.id, SPINE, ENDPAPER]);
    expect((await renders.drawing(SPINE))?.canvas.background).toBe('#aa3300ff');
  });

  it('draws a page with the pictures it brings before they are stored', async () => {
    const { made, renders, asked } = await opened();
    const page = made.pages[1];
    const blobId = 'c'.repeat(64);
    const asset = { mime: 'image/png', w: 4, h: 4, bytes: 3 };
    const image = { ...page.draw.layers[0], kind: 'image' as const, asset: blobId, w: 4, h: 4, crop: null };
    const draw = { ...page.draw, assets: { [blobId]: asset }, layers: [image] };
    renders.edited({ ...page, draw }, new Map([[blobId, new Blob(['png'])]]));
    await until(() => asked.length === 2);
    expect(asked[0].blobs.has(blobId)).toBe(true);
  });

  it('a newer content asked while an older one waits: the older is dropped, both askers get the newer', async () => {
    const { made, renders, asked, hold } = await opened();
    const page = made.pages[3];
    const open = hold();
    const first = renders.picture(made.pages[1].id, 'screen'); // keeps the queue busy
    const older = renders.picture(page.id, 'screen');
    await until(() => asked.length === 1);
    renders.edited({ ...page, draw: { ...page.draw, layers: [] } });
    const newer = renders.picture(page.id, 'screen');
    await advance(0);
    open();
    await first;
    const newest = `screen:${page.draw.canvas.background}:0`;
    expect(await (await older)?.text()).toBe(newest);
    expect(await (await newer)?.text()).toBe(newest);
    expect(asked.filter(a => a.spec.target === 'screen')).toHaveLength(2);
    renders.dispose();
  });

  it('an export’s pictures asked one after the other: one renderer for all, released once idle for a while', async () => {
    const { made, renders, released } = await opened();
    for (const p of made.pages) await renders.picture(p.id, 'print');
    await advance(IDLE_RELEASE_MS - 1);
    expect(released()).toBe(0);
    await advance(1);
    expect(released()).toBe(1);
    await renders.picture(SPINE, 'print'); // a later render wakes it again, to be released again
    await advance(IDLE_RELEASE_MS);
    expect(released()).toBe(2);
  });

  it('a render starting before the idle delay is over keeps the renderer', async () => {
    const { made, renders, released } = await opened();
    await renders.picture(made.pages[0].id, 'print');
    await advance(IDLE_RELEASE_MS - 100);
    await renders.picture(made.pages[1].id, 'print');
    await advance(IDLE_RELEASE_MS - 100);
    expect(released()).toBe(0);
  });

  it('a picture asked reads its page once from the store', async () => {
    const { store, made, renders } = await opened();
    const read = vi.spyOn(store, 'readPage');
    await renders.picture(made.pages[1].id, 'screen');
    expect(read.mock.calls.filter(c => c[1] === made.pages[1].id)).toHaveLength(1);
  });

  it('disposed: the pictures kept let go, a render finishing after writes nothing', async () => {
    const { store, made, renders, hold } = await opened();
    const write = vi.spyOn(store.renders, 'write');
    const open = hold();
    const page = made.pages[1];
    const edited = { ...page };
    renders.edited(edited, new Map([['d'.repeat(64), new Blob(['x'])]]));
    const pending = renders.picture(page.id, 'screen').catch(() => null);
    await advance(0);
    renders.dispose();
    open();
    await pending;
    await advance(0);
    expect(write).not.toHaveBeenCalled();
    expect(await renders.picture(page.id, 'screen')).toBeNull();
    expect(await renders.page(page.id)).not.toBe(edited); // the edited copy is not kept
  });

  it('a font that failed to load is tried again by the next render', async () => {
    const made = drawnBook('square', 4);
    const font = { family: 'Pipo', assetId: 'f'.repeat(64), weight: 400, style: 'normal' as const };
    const book = { ...made.book, customFonts: [font] };
    const asset = vi
      .fn<RenderStore['asset']>()
      .mockRejectedValueOnce(new Error('idb'))
      .mockResolvedValue(new Blob(['f']));
    const added: unknown[] = [];
    vi.stubGlobal(
      'FontFace',
      class {
        load() {
          return Promise.resolve(this);
        }
      },
    );
    vi.stubGlobal('document', { fonts: { add: (f: unknown) => added.push(f) } });
    const { declareBookFonts } = await import('./fonts');
    await declareBookFonts({ asset }, 'b', book);
    expect(added).toHaveLength(0);
    await declareBookFonts({ asset }, 'b', book);
    expect(added).toHaveLength(1);
    await declareBookFonts({ asset }, 'b', book);
    expect(added).toHaveLength(1); // declared once
    vi.unstubAllGlobals();
  });

  it('the spine and the endpapers: the cover module’s drawings, rendered whole', async () => {
    const { renders, asked } = await opened();
    const spine = await renders.drawing(SPINE);
    expect(spine?.layers[0]).toMatchObject({ id: SPINE_TEXT_ID, kind: 'text' });
    await renders.picture(SPINE, 'screen');
    expect(asked[0].spec.box).toEqual({ x: 0, y: 0, w: spine?.canvas.width, h: spine?.canvas.height });
    const endpaper = await renders.drawing(ENDPAPER);
    expect(renders.spec(ENDPAPER, 'print')?.box).toEqual({
      x: 0,
      y: 0,
      w: endpaper?.canvas.width,
      h: endpaper?.canvas.height,
    });
  });
});
