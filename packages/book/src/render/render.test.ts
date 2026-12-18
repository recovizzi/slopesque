// What a book is rendered to (T-156, T-090, T-252, F-191, T-154, T-150): each target's box and encoding for a cover and
// a page on either side of the binding, the spine's and the endpapers' whole drawings, the paper under a render, the
// fingerprints, the pages' words.
import { describe, expect, it } from 'vitest';
import { drawnBook, stapledBook, squareBook } from '../fixtures.js';
import { loadPage } from '../load.js';
import { SHAPES } from '../schema/format.js';
import { coverMarks, pageSurfacePx, placeOf } from '../geometry.js';
import { px } from '../units.js';
import type { Book } from '../schema/book.js';
import { endpaperDocument, spineDocument, spineSizePx } from '../cover/documents.js';
import { onPaper } from './paper.js';
import { drawingHash, renderKey } from './render-key.js';
import { pageRenderSpec, printBoxMm, RENDER_TARGETS, wholeRenderSpec } from './targets.js';
import { pagesText } from './text.js';

const { book, pages } = squareBook();
const spec = (index: number, target: (typeof RENDER_TARGETS)[number], b: Book = book) =>
  pageRenderSpec(
    b.format,
    b,
    placeOf(
      b.pages.map(p => p.role),
      index,
    ),
    target,
  );
const bleed = Math.round(px(book.format.bleedMm));
const trimW = Math.round(px(book.format.bleedMm + book.format.trimMm.w)) - bleed;

describe('render targets', () => {
  it('places the pages: the covers, the interior pages by their number', () => {
    const roles = book.pages.map(p => p.role);
    expect(placeOf(roles, 0)).toEqual({ role: 'cover-front' });
    expect(placeOf(roles, 1)).toEqual({ role: 'interior', number: 1 });
    expect(placeOf(roles, roles.length - 1)).toEqual({ role: 'cover-back' });
  });

  it('screen: the finished page, 2048 px (3072 in HD, 512 small), WebP 0.90', () => {
    for (const [target, side] of [
      ['screen', 2048],
      ['screen-hd', 3072],
      ['screen-low', 512],
    ] as const) {
      const s = spec(1, target);
      expect(s.box).toEqual({ x: bleed, y: bleed, w: trimW, h: trimW });
      expect(s).toMatchObject({ maxSide: side, type: 'image/webp', quality: 0.9 });
    }
  });

  it('a cover on screen is its whole surface (it wraps the board); its EPUB, PDF and thumbnail its board', () => {
    const surface = pageSurfacePx(book.format, book, 'cover-front');
    expect(spec(0, 'screen').box).toEqual({ x: 0, y: 0, w: surface.w, h: surface.h });
    const board = coverMarks(book.format, book, 'cover-front').face;
    const face = { x: Math.round(px(board.x)), y: Math.round(px(board.y)) };
    expect(spec(0, 'epub').box).toMatchObject(face);
    expect(spec(0, 'thumb').box).toMatchObject(face);
    const back = coverMarks(book.format, book, 'cover-back').face;
    expect(spec(book.pages.length - 1, 'pdf-screen').box.x).toBe(Math.round(px(back.x)));
    expect(spec(0, 'print').box).toEqual({ x: 0, y: 0, w: surface.w, h: surface.h });
  });

  it('EPUB: 1600 px or 2048, JPEG; PDF screen at about 200 dpi; the thumbnail 256 px', () => {
    expect(spec(2, 'epub')).toMatchObject({ maxSide: 1600, type: 'image/jpeg' });
    expect(spec(2, 'epub-large')).toMatchObject({ maxSide: 2048, type: 'image/jpeg' });
    expect(spec(2, 'pdf-screen')).toMatchObject({ maxSide: Math.round((216 / 25.4) * 200), type: 'image/jpeg' });
    expect(spec(2, 'thumb')).toMatchObject({ maxSide: 256, type: 'image/webp' });
  });

  it('print: 1:1, the bleed on the top, bottom and outer edges, cut on the binding side', () => {
    const surface = pageSurfacePx(book.format, book, 'interior');
    const right = spec(1, 'print'); // page 1: on the right, its binding on its left
    expect(right).toMatchObject({ maxSide: null, type: 'image/jpeg' });
    expect(right.box).toEqual({ x: bleed, y: 0, w: surface.w - bleed, h: surface.h });
    const left = spec(2, 'print'); // page 2: on the left, its binding on its right
    expect(left.box).toEqual({ x: 0, y: 0, w: surface.w - bleed, h: surface.h });
  });

  it('a drawing made whole (spine, endpaper): all of it', () => {
    expect(wholeRenderSpec({ w: 80, h: 2600 }, 'screen')).toMatchObject({
      box: { x: 0, y: 0, w: 80, h: 2600 },
      maxSide: 2048,
    });
  });
});

describe('the spine and the endpapers', () => {
  it('are rendered whole, at their drawing’s size', () => {
    const doc = spineDocument(book, '#204060ff');
    expect(spineSizePx(book)).toEqual({ w: doc.canvas.width, h: doc.canvas.height });
    const s = wholeRenderSpec(spineSizePx(book), 'screen');
    expect(s.box).toEqual({ x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height });
    const e = endpaperDocument(book, null);
    expect(wholeRenderSpec({ w: e.canvas.width, h: e.canvas.height }, 'print').maxSide).toBeNull();
  });

  it('the same book makes the same drawings (the render cache’s key)', async () => {
    expect(await drawingHash(spineDocument(book, '#204060ff'))).toBe(
      await drawingHash(spineDocument(structuredClone(book), '#204060ff')),
    );
    const id = 'a'.repeat(64);
    const pictured = { ...book, endpapers: { mode: 'image' as const, assetId: id } };
    const asset = { mime: 'image/png', w: 100, h: 50, bytes: 10 };
    expect(endpaperDocument(pictured, null, asset)).toEqual(endpaperDocument(pictured, null, asset));
  });
});

describe('the paper under a render', () => {
  it('a drawing without a background, or a transparent one, is drawn on white; a background is kept', () => {
    const d = pages[1].draw;
    const none = { ...d, canvas: { ...d.canvas, background: null } };
    expect(onPaper(none).canvas.background).toBe('#ffffffff');
    expect(onPaper({ ...d, canvas: { ...d.canvas, background: '#12345600' } }).canvas.background).toBe('#ffffffff');
    const blue = { ...d, canvas: { ...d.canvas, background: '#2a6fdbff' } };
    expect(onPaper(blue)).toBe(blue);
  });
});

describe('fingerprints and words', () => {
  it('the same drawing, the same hash; a change, another; the key follows the spec and the fonts', async () => {
    const a = await drawingHash(pages[1].draw);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(await drawingHash(structuredClone(pages[1].draw))).toBe(a);
    const changed = { ...pages[1].draw, canvas: { ...pages[1].draw.canvas, background: '#000000ff' } };
    expect(await drawingHash(changed)).not.toBe(a);
    const k = await renderKey(a, spec(1, 'screen'));
    expect(await renderKey(a, spec(1, 'screen'))).toBe(k);
    expect(await renderKey(a, spec(1, 'screen-low'))).not.toBe(k);
    const font = { family: 'Mine', assetId: 'b'.repeat(64), weight: 400, style: 'normal' as const };
    expect(await renderKey(a, spec(1, 'screen'), [font])).not.toBe(k);
  });

  it('the drawn book is a valid book: each page reads back as it is, at every shape', () => {
    for (const shape of SHAPES) {
      const d = drawnBook(shape, 6);
      for (const p of d.pages) {
        const r = loadPage(JSON.parse(JSON.stringify(p)), d.book);
        expect(r).toMatchObject({ ok: true, repaired: false });
        expect(p.draw.layers.length).toBeGreaterThan(1);
      }
    }
  });

  it('the words of the interior pages, by slot; covers and pages without words left out', () => {
    const drawn = drawnBook('square', 4);
    const text = pagesText(drawn.pages);
    expect(text.map(t => t.pageIndex)).toEqual([1, 2, 3, 4]);
    expect(text[0].plain).toContain('Pipo');
    expect(pagesText(pages)).toEqual([]);
  });
});

describe('a soft book’s covers rendered', () => {
  it('like a page: the cut on screen and in the thumbnail, the bleed but the spine’s side to print', () => {
    const { book } = stapledBook();
    const roles = book.pages.map(p => p.role);
    const last = book.pages.length - 1;
    const front = (t: Parameters<typeof pageRenderSpec>[3]) => pageRenderSpec(book.format, book, placeOf(roles, 0), t);
    const interior = (t: Parameters<typeof pageRenderSpec>[3]) =>
      pageRenderSpec(book.format, book, placeOf(roles, 1), t);
    for (const t of ['screen', 'screen-low', 'thumb', 'epub', 'pdf-screen'] as const)
      expect(front(t).box).toEqual(interior(t).box);
    const print = front('print').box;
    expect(print.w).toBe(Math.round((printBoxMm(book.format, 'left').w * 300) / 25.4));
    expect(pageRenderSpec(book.format, book, placeOf(roles, last), 'print').box.x).toBe(0);
  });
});
