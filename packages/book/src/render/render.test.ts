// What a book is rendered to (T-156, T-090, T-252, F-191, T-154, T-150): each target's box and encoding for a cover and
// a page on either side of the binding, the spine's and the endpapers' drawings, the fingerprints, the pages' words.
import { describe, expect, it } from 'vitest';
import { drawnBook, squareBook } from '../fixtures.js';
import { loadPage } from '../load.js';
import { SHAPES } from '../schema/format.js';
import { coverMarks, pageSurfacePx } from '../formats.js';
import { px } from '../units.js';
import type { Book } from '../schema/book.js';
import { endpaperDrawing, inkOn, lighten, sheetsOf, spineDrawing, spineSize, spineText } from './extras.js';
import { drawingHash, renderKey } from './fingerprint.js';
import { pageRenderSpec, placeOf, RENDER_TARGETS, wholeRenderSpec } from './targets.js';
import { pagesText } from './text.js';

const { book, pages } = squareBook();
const spec = (index: number, target: (typeof RENDER_TARGETS)[number], b: Book = book) =>
  pageRenderSpec(
    b.format,
    b.cover,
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
    const surface = pageSurfacePx(book.format, book.cover, 'cover-front');
    expect(spec(0, 'screen').box).toEqual({ x: 0, y: 0, w: surface.w, h: surface.h });
    const board = coverMarks(book.format, book.cover, 'cover-front').board;
    const face = { x: Math.round(px(board.x)), y: Math.round(px(board.y)) };
    expect(spec(0, 'epub').box).toMatchObject(face);
    expect(spec(0, 'thumb').box).toMatchObject(face);
    const back = coverMarks(book.format, book.cover, 'cover-back').board;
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
    const surface = pageSurfacePx(book.format, book.cover, 'interior');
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
  it('the spine: its width from the sheets, the boards’ height', () => {
    expect(sheetsOf(book)).toBe(2);
    const s = spineSize(book);
    expect(s.h).toBe(Math.round(px(216 + 2 * book.cover.overhangMm)));
    expect(s.w).toBe(Math.round(px(2 * 2.5 + 1.5 + 0.5)));
  });

  it('auto: the cover’s colour, title and author when there is room; a thin spine: the title alone, reduced, cut', () => {
    const thick = { ...book, pages: [...book.pages, ...Array.from({ length: 80 }, () => book.pages[1])] };
    const t = spineText(thick, '#204060');
    expect(t).toMatchObject({ colour: '#204060', text: 'Pipo le petit nuage · gente personne', cut: false });
    const long = 'Une très très longue histoire '.repeat(6);
    const thin = spineText({ ...book, title: long }, '#ffffff');
    expect(thin.text.endsWith('…')).toBe(true);
    expect(thin.cut).toBe(true);
  });

  it('custom: its text and colour', () => {
    const t = spineText({ ...book, spine: { mode: 'custom', text: 'Pipo', color: '#aa0000' } }, '#ffffff');
    expect(t).toMatchObject({ colour: '#aa0000', text: 'Pipo', cut: false });
  });

  it('the spine’s drawing: its colour, its words up its length (French: from the bottom up)', () => {
    const doc = spineDrawing(book, '#204060');
    expect(doc.canvas).toMatchObject({ format: 'fixed', background: '#204060ff', ...{ width: spineSize(book).w } });
    expect(doc.layers).toHaveLength(1);
    const [text] = doc.layers;
    expect(text).toMatchObject({ kind: 'text', font: 'patrick', fill: '#fff8ecff' });
    expect(text.t.rotation).toBe(-90);
    expect(spineDrawing({ ...book, language: 'en' }, '#ffffff').layers[0].t.rotation).toBe(90);
    // the same book, the same drawing (the render cache's key)
    expect(spineDrawing(book, '#204060')).toEqual(doc);
    expect(
      spineDrawing({ ...book, spine: { mode: 'custom', text: 'X', color: '#AA0000' } }, '#fff').canvas.background,
    ).toBe('#aa0000ff');
  });

  it('the endpapers: the cover’s colour lightened, a colour, or a picture covering them', () => {
    expect(endpaperDrawing(book, '#204060', null).canvas.background).toBe(`${lighten('#204060', 0.72)}ff`);
    const coloured = endpaperDrawing({ ...book, endpapers: { mode: 'color', color: '#123456' } }, '#fff', null);
    expect(coloured.canvas.background).toBe('#123456ff');
    const asset = { mime: 'image/png', w: 100, h: 50, bytes: 10 };
    const id = 'a'.repeat(64);
    const pictured = endpaperDrawing({ ...book, endpapers: { mode: 'image', assetId: id } }, '#fff', { id, asset });
    expect(pictured.layers[0]).toMatchObject({ kind: 'image', asset: id });
    expect(endpaperDrawing({ ...book, endpapers: { mode: 'image', assetId: id } }, '#fff', { id, asset })).toEqual(
      pictured,
    );
    expect(pictured.assets[id]).toEqual(asset);
    const k = pictured.layers[0].t.scaleX;
    expect(100 * k).toBeGreaterThanOrEqual(pictured.canvas.width);
    expect(50 * k).toBeGreaterThanOrEqual(pictured.canvas.height - 1e-6);
  });

  it('colours: lighten toward white, ink that reads on its paper', () => {
    expect(lighten('#000000', 0.5)).toBe('#808080');
    expect(lighten('#ff0000ff', 1)).toBe('#ffffff');
    expect(inkOn('#ffffff')).toBe('#222222');
    expect(inkOn('#102030')).toBe('#fff8ec');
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
