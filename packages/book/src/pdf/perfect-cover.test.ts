// A perfect bound book's printer's cover (R2B-02, F-193b, T-262, TESTS.md § 3 structural checks), read back by pdf-lib:
// two pages — the sheet's outer side [quatrième | dos | couverture] with its spine, its inner side [2ᵉ | 3ᵉ de
// couverture] the garde edge to edge but for the glue's band (R2B-01) —, each the open spread as TrimBox (2W + the
// spine), 3 mm of bleed on its four edges, the folds' marks at the spine's edges; the spine from the printer's paper.
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { softCoverTemplate } from '../cover/print-soft-cover.js';
import { perfectBook } from '../fixtures.js';
import { makeFormat, PERFECT_GLUE_MM, perfectSpineMm, type Rect } from '../geometry.js';
import { SHAPES } from '../schema/format.js';
import { coverPlan, type PlannedPage } from './layout.js';
import { MARK_ROOM_MM } from './marks.js';
import { flatJpeg, keptWriter } from './pdf-test-support.js';
import { PT_PER_MM } from './writer.js';

const JPEG = flatJpeg(8, 8);
const options = { paperMm: 0.06, boardMm: 2.5, spineColor: '#3366cc', marks: true };
const { book } = perfectBook();
const last = book.pages.length - 1;
const SPINE = perfectSpineMm(80);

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

describe('a perfect bound book’s printer’s cover (R2B-02)', () => {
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

  it('inside: the garde behind each cover edge to edge, the glue’s band blank around the spine (R2B-01)', () => {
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

describe('the perfect bound cover’s template', () => {
  it('folds at the spine’s edges; the gardes behind their covers', () => {
    for (const shape of SHAPES) {
      const format = makeFormat(shape, 'print');
      const t = softCoverTemplate(format, 6);
      const { w, h } = format.trimMm;
      expect(t.size).toEqual({ w: 2 * w + 6 + 6, h: h + 6 });
      expect(t.folds).toEqual([3 + w, 3 + w + 6]);
      expect(t.spine).toEqual({ x: 3 + w, y: 0, w: 6, h: h + 6 });
      expect(t.spineFace).toEqual({ x: 3 + w, y: 3, w: 6, h });
      expect(t.front.x).toBe(3 + w + 6);
      expect(t.backInside.box.x + 3).toBe(t.folds[1]);
    }
  });
});
