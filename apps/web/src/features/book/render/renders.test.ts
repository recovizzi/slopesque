// The pictures of an open book (spec § 8, F-102, T-150, T-154, T-156): rendered once and kept (memory, then the book's
// render-cache), each target's box, the spine and the endpapers, a page being edited rendered again small then in
// full after half a second, an outdated render dropped, the pages one at a time for an export. The drawing's renderer
// is a stand-in that says what it was asked (the real one is tried by the end-to-end suite).
import { drawnBook, squareBook } from '@slopesque/book/fixtures';
import { pageSurfacePx, SPINE_TEXT_ID, type DrawDocument, type Page, type RenderSpec } from '@slopesque/book';
import { describe, expect, it } from 'vitest';
import { MemoryBooks } from '../storage';
import { bookPictures, BookRenders, ENDPAPER, SPINE, type Rasterizer } from './index';

interface Asked {
  doc: DrawDocument;
  blobs: ReadonlyMap<string, Blob>;
  spec: RenderSpec;
}

function fakeRaster() {
  const asked: Asked[] = [];
  let released = 0;
  const raster: Rasterizer = {
    still: async (doc, blobs, spec) => {
      asked.push({ doc, blobs, spec });
      await new Promise(r => setTimeout(r, 40));
      return new Blob([`${spec.target}:${doc.canvas.background}:${doc.layers.length}`], { type: spec.type });
    },
    release: () => void released++,
  };
  return { raster, asked, released: () => released };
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

const until = async (ok: () => boolean, ms = 3000) => {
  for (let t = 0; t < ms && !ok(); t += 20) await new Promise(r => setTimeout(r, 20));
  expect(ok()).toBe(true);
};

describe('the pictures of a book', () => {
  it('renders a page once: then from memory, and in another panel’s life from the book’s render cache', async () => {
    const { store, made, renders, asked } = await opened();
    const id = made.pages[1].id;
    const a = await renders.picture(id, 'screen');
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
    const surface = pageSurfacePx(made.book.format, made.book.cover, 'cover-front');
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
    await new Promise(r => setTimeout(r, 200));
    renders.edited(edit('#222222ff'));
    await new Promise(r => setTimeout(r, 300));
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
    const { made, renders, asked } = await opened();
    const page = made.pages[3];
    const first = renders.picture(made.pages[1].id, 'screen'); // keeps the queue busy
    const older = renders.picture(page.id, 'screen');
    await new Promise(r => setTimeout(r, 0));
    renders.edited({ ...page, draw: { ...page.draw, layers: [] } });
    const newer = renders.picture(page.id, 'screen');
    await first;
    const newest = `screen:${page.draw.canvas.background}:0`;
    expect(await (await older)?.text()).toBe(newest);
    expect(await (await newer)?.text()).toBe(newest);
    expect(asked.filter(a => a.spec.target === 'screen')).toHaveLength(2);
    renders.dispose();
  });

  it('an export takes the pages one at a time, in the book’s order, and stops when asked', async () => {
    const { made, renders, asked, released } = await opened();
    const got: number[] = [];
    for await (const p of bookPictures(renders, 'print')) {
      got.push(p.index);
      expect(asked).toHaveLength(p.index + 1); // the next page is not rendered before this one is taken
    }
    expect(got).toEqual(made.pages.map((_, i) => i));
    expect(released()).toBeGreaterThan(0);
    const stop = new AbortController();
    const some: number[] = [];
    for await (const p of bookPictures(renders, 'epub', stop.signal)) {
      some.push(p.index);
      if (p.index === 1) stop.abort();
    }
    expect(some).toEqual([0, 1]);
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
