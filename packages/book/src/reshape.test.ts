// « Dupliquer vers un autre format » (spec F-044, TS-NEW-07): square → landscape, the layers' centres in proportion
// and their sizes kept, the background covering the new page, the main text zone laid again at the margins, every page
// « à vérifier », the original untouched.
import { makeRich, makeShape, setPin, type Layer } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import { EMPTY_HASH } from './create.js';
import { estimateText, layerBounds } from './draw-seam.js';
import { pageSurfacePx } from './formats.js';
import { reshapeBook, reshapePage, reshapeTo } from './reshape.js';
import type { Page } from './schema/page.js';
import { book, json, pages } from './test-support.js';
import { mainZonePx } from './text-page.js';

const text = {
  v: 1,
  dialect: 'book',
  content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [] }],
};
const withLayers = (page: Page, ...layers: Layer[]): Page => ({ ...page, draw: { ...page.draw, layers } });

describe('the skeleton', () => {
  it('takes the new shape in its margin profile, every page « à vérifier »', () => {
    const b = book();
    const r = reshapeBook(b, 'landscape');
    expect(r.format).toEqual({ ...b.format, shape: 'landscape', trimMm: { w: 254, h: 203 } });
    expect(r.pages.every(p => p.review)).toBe(true);
    expect(r.pages.map(p => p.id)).toEqual(b.pages.map(p => p.id));
    expect(b.pages.some(p => p.review)).toBe(false);
    expect(reshapeBook(b, 'square')).toBe(b);
  });
});

describe('a page', () => {
  const square = book();
  const landscape = reshapeBook(square, 'landscape');
  const p = pages()[1];

  it('goes to the new size, the layers’ centres in proportion, their sizes kept', () => {
    const star = makeShape(p.draw, { shape: 'star', w: 300, h: 300, strokeWidth: 0 }, { x: 655, y: 1311 });
    const page = withLayers(p, star);
    const r = reshapePage(page, landscape);
    const size = pageSurfacePx(landscape.format, landscape.cover, 'interior');
    expect(r.draw.canvas).toMatchObject({ width: size.w, height: size.h, format: 'fixed' });
    const [s] = r.draw.layers;
    expect(s.t.x).toBeCloseTo((655 * size.w) / p.draw.canvas.width, 6);
    expect(s.t.y).toBeCloseTo((1311 * size.h) / p.draw.canvas.height, 6);
    expect(s.kind === 'shape' && s.w).toBe(300);
    expect(r).toMatchObject({ history: null, contentHash: EMPTY_HASH, id: p.id });
  });

  it('its pinned background, locked, covers the new page and stays locked', () => {
    const bg = makeShape(p.draw, { shape: 'rect', w: 2622, h: 2622, strokeWidth: 0 }, { x: 1311, y: 1311 });
    const page = withLayers(p, { ...bg, locked: true });
    const pinned = { ...page, draw: setPin(page.draw, bg.id, 'bottom') };
    const r = reshapePage(pinned, landscape);
    const [l] = r.draw.layers;
    const box = layerBounds(l, estimateText)!;
    expect(box.x).toBeLessThanOrEqual(1e-6);
    expect(box.y).toBeLessThanOrEqual(1e-6);
    expect(box.x + box.w).toBeGreaterThanOrEqual(r.draw.canvas.width - 1e-6);
    expect(box.y + box.h).toBeGreaterThanOrEqual(r.draw.canvas.height - 1e-6);
    expect(l).toMatchObject({ locked: true, pin: 'bottom' });
  });

  it('its main text zone is laid again at the new margins, in the same preset', () => {
    const wide = mainZonePx(square.format, 1, 'wide');
    const main = { ...makeRich(p.draw, { w: wide.w, h: wide.h, doc: text, valign: 'top' }, wide), locked: true };
    const page = { ...withLayers(p, main), mainText: main.id };
    const r = reshapePage(page, landscape);
    const z = mainZonePx(landscape.format, 1, 'wide');
    expect(r.draw.layers[0]).toMatchObject({ w: z.w, h: z.h, locked: true, t: { x: z.x, y: z.y } });
  });

  it('a main zone of no preset takes the normal one', () => {
    const main = makeRich(p.draw, { w: 900, h: 400, doc: text, valign: 'top' }, { x: 900, y: 900 });
    const r = reshapePage({ ...withLayers(p, main), mainText: main.id }, landscape);
    const z = mainZonePx(landscape.format, 1, 'normal');
    expect(r.draw.layers[0]).toMatchObject({ w: z.w, h: z.h, t: { x: z.x, y: z.y } });
  });

  it('a cover goes to the new cover’s size', () => {
    const r = reshapePage(pages()[0], landscape);
    const size = pageSurfacePx(landscape.format, landscape.cover, 'cover-front');
    expect([r.draw.canvas.width, r.draw.canvas.height]).toEqual([size.w, size.h]);
  });

  it('a page already at the size is left as it is', () => {
    expect(reshapePage(p, square)).toBe(p);
  });
});

describe('the whole book', () => {
  it('square → landscape: a new skeleton and pages, the original untouched', () => {
    const b = book();
    const ps = pages();
    const before = json({ b, ps });
    const r = reshapeTo('landscape');
    const copy = r.book(b);
    const out = ps.map(p => r.page(p, copy));
    expect(copy.format.shape).toBe('landscape');
    expect(out.every(p => p.draw.canvas.width > p.draw.canvas.height || p.role !== 'interior')).toBe(true);
    expect(json({ b, ps })).toEqual(before);
  });
});
