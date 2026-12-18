// The printer's covers planned and written, read back by pdf-lib: a stapled book's (two pages — the sheet's outer side
// [quatrième | couverture], its inner side [2ᵉ | 3ᵉ de couverture], the garde edge to edge —, no spine whatever the
// book's thickness) and a perfect bound book's (the outer side [quatrième | dos | couverture] with its spine, the inner
// one the garde edge to edge but for the glue's band, the spine from the printer's paper); each the open spread as
// TrimBox, 3 mm of bleed on its four edges, its marks outside the bleed.
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { createBook } from '../create.js';
import { endpaperSizeMm } from '../cover/endpapers.js';
import { perfectBook, stapledBook } from '../fixtures.js';
import { PERFECT_GLUE_MM, perfectSpineMm, placeOf, type Rect } from '../geometry.js';
import { pageRenderSpec } from '../render/targets.js';
import { PX_PER_MM } from '../units.js';
import { coverPlan, type PlannedPage } from './layout.js';
import { MARK_ROOM_MM } from './marks.js';
import { flatJpeg, keptWriter } from './pdf-test-support.js';
import { PT_PER_MM } from '../units.js';

const JPEG = flatJpeg(8, 8);
const SOFT = { kind: 'stapled', finish: 'paper' } as const;
const soft = (interiorPages: number) =>
  createBook({ title: 'Le petit journal', author: 'Léa', shape: 'square', interiorPages, binding: SOFT }).book;

async function boxesOf(plan: PlannedPage[]) {
  const k = keptWriter();
  for (const p of plan)
    k.writer.addPage({ ...p, images: p.pictures.map(pic => ({ jpeg: JPEG, box: pic.box, clip: pic.clip })) });
  k.writer.end();
  const mm = (b: { x: number; y: number; width: number; height: number }): Rect => ({
    x: b.x / PT_PER_MM,
    y: b.y / PT_PER_MM,
    w: b.width / PT_PER_MM,
    h: b.height / PT_PER_MM,
  });
  return (await PDFDocument.load(k.bytes()))
    .getPages()
    .map(p => ({ media: mm(p.getMediaBox()), bleed: mm(p.getBleedBox()), trim: mm(p.getTrimBox()) }));
}
const closeMm = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);
const sources = (p: PlannedPage) => p.pictures.map(x => (x.source.kind === 'page' ? x.source.index : x.source.kind));

describe('a soft book’s printer’s cover (F-193b)', () => {
  const options = { paperMm: 0.1, boardMm: 2.5, spineColor: '#3366cc', marks: true };
  const { book } = stapledBook();
  const last = book.pages.length - 1;

  it('is two pages: TrimBox 2W × H, BleedBox 3 mm more on each edge, the marks’ room around', async () => {
    for (const marks of [true, false]) {
      const pages = await boxesOf(coverPlan(book, { ...options, marks }));
      expect(pages).toHaveLength(2);
      const room = marks ? MARK_ROOM_MM : 0;
      for (const { media, bleed, trim } of pages) {
        closeMm(trim.w, 2 * 216);
        closeMm(trim.h, 216);
        closeMm(bleed.w, 2 * 216 + 6);
        closeMm(bleed.h, 216 + 6);
        closeMm(trim.x - bleed.x, 3);
        closeMm(trim.y - bleed.y, 3);
        closeMm(bleed.x - media.x, room);
        closeMm(media.w, bleed.w + 2 * room);
        closeMm(media.h, bleed.h + 2 * room);
      }
    }
  });

  it('outside, the back cover then the front, each its print picture; inside, the garde edge to edge', () => {
    const [outer, inner] = coverPlan(book, options);
    const room = MARK_ROOM_MM;
    expect(sources(outer)).toEqual([last, 0]);
    expect(outer.fills).toBeUndefined();
    const [c4, c1] = outer.pictures.map(p => p.box);
    expect(c4).toEqual({ x: room, y: room, w: 219, h: 222 });
    expect(c1).toEqual({ x: room + 3 + 216, y: room, w: 219, h: 222 });
    // each box is its cover's print picture, at 300 dpi
    for (const [i, box] of [
      [last, c4],
      [0, c1],
    ] as const) {
      const spec = pageRenderSpec(
        book.format,
        book,
        placeOf(
          book.pages.map(p => p.role),
          i,
        ),
        'print',
      );
      expect(Math.abs(spec.box.w - box.w * PX_PER_MM)).toBeLessThan(1);
      expect(Math.abs(spec.box.h - box.h * PX_PER_MM)).toBeLessThan(1);
    }
    expect(sources(inner)).toEqual(['endpaper', 'endpaper']);
    // the garde's whole drawing (its page and its bleed) behind each cover, cut at the fold: the sheet's back covered
    const size = endpaperSizeMm(book);
    expect(size).toEqual({ w: 222, h: 222 });
    expect(inner.pictures.map(p => p.box)).toEqual([
      { x: room, y: room, ...size },
      { x: room + 216, y: room, ...size },
    ]);
    expect(inner.pictures.map(p => p.clip)).toEqual([
      { x: room, y: room, w: 219, h: 222 },
      { x: room + 219, y: room, w: 219, h: 222 },
    ]);
    expect(inner.fills).toBeUndefined();
  });

  it('has no spine: the same sheet for 4 or 68 interior pages, whatever the paper and the board', () => {
    const thin = coverPlan(soft(4), options);
    const thick = coverPlan(soft(68), { ...options, paperMm: 0.3, boardMm: 4 });
    expect(thick.map(p => p.size)).toEqual(thin.map(p => p.size));
    expect(thick.map(p => p.pictures.map(x => x.box))).toEqual(thin.map(p => p.pictures.map(x => x.box)));
    expect(thin.flatMap(sources)).not.toContain('spine');
  });

  it('draws the trim marks and the fold’s outside the bleed, none when not asked', () => {
    for (const p of coverPlan(book, options)) {
      const b = p.bleed!;
      expect(p.marks).toHaveLength(8 + 2);
      const fold = b.x + b.w / 2;
      expect(p.marks.filter(l => l.x1 === fold && l.x2 === fold)).toHaveLength(2);
      for (const l of p.marks) {
        const ys = [l.y1, l.y2],
          xs = [l.x1, l.x2];
        const above = ys.every(y => y <= b.y) || ys.every(y => y >= b.y + b.h);
        const beside = xs.every(x => x <= b.x) || xs.every(x => x >= b.x + b.w);
        expect(above || beside).toBe(true);
        expect(Math.min(...xs, ...ys)).toBeGreaterThanOrEqual(0);
        expect(Math.max(...xs)).toBeLessThanOrEqual(p.size.w);
      }
    }
    expect(coverPlan(book, { ...options, marks: false }).flatMap(p => p.marks)).toEqual([]);
  });
});

describe('a perfect bound book’s printer’s cover', () => {
  const options = { paperMm: 0.06, boardMm: 2.5, spineColor: '#3366cc', marks: true };
  const { book } = perfectBook();
  const last = book.pages.length - 1;
  const SPINE = perfectSpineMm(80);

  it('is two pages: TrimBox 2W + the spine × H, BleedBox 3 mm more on each edge, the marks’ room around', async () => {
    expect(SPINE).toBeCloseTo(5.4, 9);
    for (const marks of [true, false]) {
      const pages = await boxesOf(coverPlan(book, { ...options, marks }));
      expect(pages).toHaveLength(2);
      const room = marks ? MARK_ROOM_MM : 0;
      for (const { media, bleed, trim } of pages) {
        closeMm(trim.w, 2 * 216 + SPINE);
        closeMm(trim.h, 216);
        closeMm(bleed.w, 2 * 216 + SPINE + 6);
        closeMm(bleed.h, 216 + 6);
        closeMm(trim.x - bleed.x, 3);
        closeMm(bleed.x - media.x, room);
      }
    }
  });

  it('outside: the back cover, the spine on its colour, the front cover; the folds marked at the spine’s edges', () => {
    const [outer] = coverPlan(book, options);
    const room = MARK_ROOM_MM;
    expect(sources(outer)).toEqual(['spine', last, 0]);
    const [spine, c4, c1] = outer.pictures.map(p => p.box);
    expect(c4).toEqual({ x: room, y: room, w: 219, h: 222 });
    expect(c1.x).toBeCloseTo(room + 3 + 216 + SPINE, 9);
    expect(spine.x).toBeCloseTo(room + 219, 9);
    expect(spine.w).toBeCloseTo(SPINE, 9);
    expect([spine.y, spine.h]).toEqual([room + 3, 216]);
    expect(outer.fills).toHaveLength(1);
    const band = outer.fills![0];
    expect(band.color).toBe('#3366cc');
    expect(band.box.x).toBeCloseTo(room + 219, 9);
    expect(band.box.w).toBeCloseTo(SPINE, 9);
    expect(band.box.h).toBe(222);
    const folds = [room + 219, room + 219 + SPINE];
    for (const x of folds) expect(outer.marks.filter(l => l.x1 === x && l.x2 === x)).toHaveLength(2);
    expect(outer.marks).toHaveLength(8 + 4);
  });

  it('inside: the garde behind each cover edge to edge, the glue’s band blank around the spine', () => {
    const [, inner] = coverPlan(book, options);
    const room = MARK_ROOM_MM;
    expect(sources(inner)).toEqual(['endpaper', 'endpaper']);
    expect(inner.fills).toBeUndefined();
    const [front, back] = inner.pictures;
    expect(front.box).toEqual({ x: room, y: room, w: 222, h: 222 });
    expect(front.clip!.x).toBe(room);
    expect(front.clip!.x + front.clip!.w).toBeCloseTo(room + 219 - PERFECT_GLUE_MM, 9);
    expect(back.clip!.x).toBeCloseTo(room + 219 + SPINE + PERFECT_GLUE_MM, 9);
    expect(back.clip!.x + back.clip!.w).toBeCloseTo(room + 2 * 219 + SPINE, 9);
    // the blank band: the spine and the glue on each side of it
    expect(back.clip!.x - (front.clip!.x + front.clip!.w)).toBeCloseTo(SPINE + 2 * PERFECT_GLUE_MM, 9);
    expect(back.box.x).toBeCloseTo(room + 216 + SPINE, 9);
  });

  it('widens the spine’s band with the printer’s paper, its drawing at its own width in the middle', () => {
    const [outer] = coverPlan(book, { ...options, paperMm: 0.1 });
    const band = outer.fills![0].box;
    expect(band.w).toBeCloseTo(perfectSpineMm(80, 0.1), 9);
    const spine = outer.pictures[0].box;
    expect(spine.w).toBeCloseTo(SPINE, 9);
    expect(spine.x + spine.w / 2).toBeCloseTo(band.x + band.w / 2, 9);
    const thin = coverPlan(perfectBook(24).book, options)[0];
    expect(thin.fills![0].box.w).toBeCloseTo(perfectSpineMm(24), 9);
  });
});
