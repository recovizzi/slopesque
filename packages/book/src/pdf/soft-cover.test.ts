// A stapled book's printer's cover and screen PDF (F-193b, F-191, T-262, TESTS.md § 3 structural checks), read back by
// pdf-lib: two pages — the sheet's outer side [quatrième | couverture], its inner side [2ᵉ | 3ᵉ de couverture], the
// garde edge to edge —, each the open spread as TrimBox, 3 mm of bleed on its four edges, no spine whatever the book's
// thickness; its marks outside the bleed; the screen PDF's covers at their finished size.
import { PDFDocument } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { softCoverTemplate } from '../cover/print-soft-cover.js';
import { endpaperSizeMm } from '../cover/endpapers.js';
import { createBook } from '../create.js';
import { softBook } from '../fixtures.js';
import { makeFormat, type Rect } from '../geometry.js';
import { SHAPES } from '../schema/format.js';
import { pageRenderSpec, placeOf } from '../render/targets.js';
import { PX_PER_MM } from '../units.js';
import { coverPlan, screenPlan, type PlannedPage } from './layout.js';
import { MARK_ROOM_MM } from './marks.js';
import { flatJpeg, keptWriter } from './pdf-test-support.js';
import { PT_PER_MM } from './writer.js';

const JPEG = flatJpeg(8, 8);
const options = { paperMm: 0.1, boardMm: 2.5, spineColor: '#3366cc', marks: true };
const SOFT = { kind: 'softcover', finish: 'paper' } as const;
const soft = (interiorPages: number) =>
  createBook({ title: 'Le petit journal', author: 'Léa', shape: 'square', interiorPages, binding: SOFT }).book;
const { book } = softBook();
const last = book.pages.length - 1;

async function boxesOf(plan: PlannedPage[]) {
  const k = keptWriter();
  for (const p of plan) k.writer.addPage({ ...p, images: p.pictures.map(pic => ({ jpeg: JPEG, box: pic.box })) });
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
  it('is two pages: TrimBox 2W × H, BleedBox 3 mm more on each edge, the marks’ room around (X-P4)', async () => {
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

  it('outside, the back cover then the front, each its print picture; inside, the garde edge to edge (R2B-01)', () => {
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

describe('the soft cover’s template', () => {
  it('folds in the middle; turned over, each garde lies behind its cover, the two meeting at the fold', () => {
    for (const shape of SHAPES) {
      const format = makeFormat(shape, 'print');
      const t = softCoverTemplate(format);
      const { w, h } = format.trimMm;
      expect(t.size).toEqual({ w: 2 * w + 6, h: h + 6 });
      expect(t.folds).toEqual([t.size.w / 2]);
      expect([t.spine, t.spineFace]).toEqual([null, null]);
      expect(t.back.w + t.front.w).toBe(t.size.w);
      // the sheet turned over around its fold's axis: x becomes size.w - x; each garde's finished page behind its
      // cover's, the two clips covering the whole sheet
      const behind = (r: Rect) => ({ ...r, x: t.size.w - r.x - r.w });
      const finished = (c: { box: Rect }) => ({ x: c.box.x + 3, y: 3, w, h });
      expect(behind(finished(t.frontInside))).toEqual({ x: t.folds[0], y: 3, w, h });
      expect(behind(finished(t.backInside))).toEqual({ x: 3, y: 3, w, h });
      expect(t.frontInside.clip.w + t.backInside.clip.w).toBe(t.size.w);
      expect(t.backInside.clip.x).toBe(t.folds[0]);
    }
  });
});

describe('a soft book’s screen PDF (F-191)', () => {
  it('shows its covers at their finished size, a page’s; in spreads n/2 + 3 pages', () => {
    const plan = screenPlan(book, false);
    expect(plan[0].size).toEqual(book.format.trimMm);
    expect(plan[last].size).toEqual(book.format.trimMm);
    const interior = book.pages.length - 2;
    expect(screenPlan(book, true)).toHaveLength(interior / 2 + 3);
  });
});
