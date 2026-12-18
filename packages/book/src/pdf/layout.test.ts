// The book's PDFs planned and written, read back by pdf-lib (F-191…F-193, T-261, T-262): the screen PDF a page a page
// or in spreads as the open book, the printer's boxes to the hundredth of a millimetre and its trim marks outside the
// bleed, a hard book's printer's cover in one page with its fold marks (a soft or perfect bound book's: in
// cover-plan.test.ts).
import { PDFDocument, type PDFPage } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { bigBook, stapledBook, squareBook } from '../fixtures.js';
import { COVER_GEOMETRY, coverMarks, pageGeometry, placeOf, sheetCount, spineWidthMm, type Rect } from '../geometry.js';
import { pageRenderSpec } from '../render/targets.js';
import { PX_PER_MM } from '../units.js';
import { coverPlan, printPlan, screenPlan, type PlannedPage } from './layout.js';
import { MARK_ROOM_MM } from './marks.js';
import { flatJpeg, keptWriter } from './pdf-test-support.js';
import { PT_PER_MM } from '../units.js';

const JPEG = flatJpeg(8, 8);
const book = (interior: number) => bigBook(interior).book;

/** The plan written (each picture a small JPEG) and read back. */
async function written(plan: PlannedPage[]): Promise<PDFPage[]> {
  const k = keptWriter();
  for (const p of plan) k.writer.addPage({ ...p, images: p.pictures.map(pic => ({ jpeg: JPEG, box: pic.box })) });
  k.writer.end();
  return (await PDFDocument.load(k.bytes())).getPages();
}
const mm = (b: { x: number; y: number; width: number; height: number }): Rect => ({
  x: b.x / PT_PER_MM,
  y: b.y / PT_PER_MM,
  w: b.width / PT_PER_MM,
  h: b.height / PT_PER_MM,
});
/** Within a hundredth of a millimetre. */
const closeMm = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(0.01);
const contains = (a: Rect, b: Rect) =>
  a.x <= b.x + 1e-6 && a.y <= b.y + 1e-6 && a.x + a.w >= b.x + b.w - 1e-6 && a.y + a.h >= b.y + b.h - 1e-6;
const sources = (p: PlannedPage) => p.pictures.map(x => (x.source.kind === 'page' ? x.source.index : x.source.kind));

describe('the screen PDF (F-191)', () => {
  it('has a page a page of the book, at its finished size — a cover at its board’s face', async () => {
    const b = squareBook().book;
    const plan = screenPlan(b, false);
    const pages = await written(plan);
    expect(pages).toHaveLength(b.pages.length);
    const face = coverMarks(b.format, b, 'cover-front').face;
    closeMm(mm(pages[0].getMediaBox()).w, face.w);
    closeMm(mm(pages[0].getMediaBox()).h, face.h);
    closeMm(pages[1].getWidth(), 612.28);
    closeMm(mm(pages[1].getMediaBox()).w, 216);
    expect(plan.map(sources)).toEqual(b.pages.map((_, i) => [i]));
    // the picture is the pdf-screen target of the same page: same proportions
    const spec = pageRenderSpec(
      b.format,
      b,
      placeOf(
        b.pages.map(p => p.role),
        0,
      ),
      'pdf-screen',
    );
    expect(spec.box.w / spec.box.h).toBeCloseTo(face.w / face.h, 2);
  });

  it('in spreads, shows the open book: the front cover alone, page 1 facing the endpaper… the back cover alone', async () => {
    const b = book(24);
    const plan = screenPlan(b, true);
    expect(plan).toHaveLength(15);
    expect(plan.map(sources)).toEqual([
      [0],
      ['endpaper', 1],
      ...Array.from({ length: 11 }, (_, i) => [2 + 2 * i, 3 + 2 * i]),
      [24, 'endpaper'],
      [25],
    ]);
    const pages = await written(plan);
    closeMm(mm(pages[1].getMediaBox()).w, 432);
    closeMm(mm(pages[1].getMediaBox()).h, 216);
    closeMm(mm(pages[14].getMediaBox()).w, coverMarks(b.format, b, 'cover-back').face.w);
    expect(plan[3].pictures.map(p => p.box.x)).toEqual([0, 216]);
  });

  it('a soft book shows its covers at their finished size, a page’s; in spreads n/2 + 3 pages', () => {
    const { book: soft } = stapledBook();
    const last = soft.pages.length - 1;
    const plan = screenPlan(soft, false);
    expect(plan[0].size).toEqual(soft.format.trimMm);
    expect(plan[last].size).toEqual(soft.format.trimMm);
    const interior = soft.pages.length - 2;
    expect(screenPlan(soft, true)).toHaveLength(interior / 2 + 3);
  });
});

describe('the printer’s PDF (F-192, T-261)', () => {
  it('has an interior page a page, MediaBox ⊇ BleedBox ⊇ TrimBox to the hundredth of a millimetre', async () => {
    const b = book(24);
    for (const marks of [true, false]) {
      const plan = printPlan(b, marks);
      const pages = await written(plan);
      expect(pages).toHaveLength(24);
      pages.forEach((page, i) => {
        const [media, bleed, trim] = [page.getMediaBox(), page.getBleedBox(), page.getTrimBox()].map(mm);
        expect(contains(media, bleed) && contains(bleed, trim)).toBe(true);
        closeMm(trim.w, 216);
        closeMm(trim.h, 216);
        // 3 mm on the top, the bottom and the outer edge; the binding's side cut at the finished page
        const right = (i + 1) % 2 === 1; // page 1 on the right: its binding on its left
        closeMm(trim.x - bleed.x, right ? 0 : 3);
        closeMm(bleed.x + bleed.w - trim.x - trim.w, right ? 3 : 0);
        closeMm(trim.y - bleed.y, 3);
        closeMm(bleed.y + bleed.h - trim.y - trim.h, 3);
        const room = marks ? MARK_ROOM_MM : 0;
        closeMm(bleed.x - media.x, room);
        closeMm(media.w - bleed.w, 2 * room);
        closeMm(media.h - bleed.h, 2 * room);
      });
    }
  });

  it('puts the print target’s picture on the BleedBox: the same box of the page’s drawing, at 300 dpi', () => {
    const b = book(4);
    const plan = printPlan(b, true);
    plan.forEach((p, i) => {
      const spec = pageRenderSpec(b.format, b, { role: 'interior', number: i + 1 }, 'print');
      expect(p.pictures).toEqual([{ source: { kind: 'page', index: i + 1 }, box: p.bleed }]);
      expect(Math.abs(spec.box.w - p.bleed!.w * PX_PER_MM)).toBeLessThan(1);
      expect(Math.abs(spec.box.h - p.bleed!.h * PX_PER_MM)).toBeLessThan(1);
      // where the finished page sits in the picture, as in the drawing
      const g = pageGeometry(b.format, i % 2 === 0 ? 'left' : 'right');
      expect(Math.abs((p.trim!.x - p.bleed!.x) * PX_PER_MM - (g.trim.x * PX_PER_MM - spec.box.x))).toBeLessThan(1);
    });
  });

  it('draws its trim marks outside the bleed, inside the page; none when not asked', () => {
    const [p] = printPlan(book(4), true);
    const bleed = p.bleed!;
    expect(p.marks).toHaveLength(8);
    const outside = (x: number, y: number) =>
      x <= bleed.x || x >= bleed.x + bleed.w || y <= bleed.y || y >= bleed.y + bleed.h;
    for (const l of p.marks) {
      expect(outside(l.x1, l.y1) && outside(l.x2, l.y2)).toBe(true);
      for (const [x, y] of [
        [l.x1, l.y1],
        [l.x2, l.y2],
      ])
        expect(x >= 0 && y >= 0 && x <= p.size.w && y <= p.size.h).toBe(true);
    }
    expect(printPlan(book(4), false)[0].marks).toEqual([]);
  });
});

describe('the printer’s cover (F-193, T-262)', () => {
  const options = { paperMm: 0.1, boardMm: 2.5, spineColor: '#3366cc', endpaperColor: '#f0e0d0', marks: true };
  /** A hard book's cover: one page. */
  const hardCover = (b: ReturnType<typeof book>, o = options) => {
    const plan = coverPlan(b, o);
    expect(plan).toHaveLength(1);
    return plan[0];
  };

  it('is one page: flap, back, hinge, spine, hinge, front, flap, its sheet the TrimBox', async () => {
    const b = book(24);
    const plan = hardCover(b);
    const [page] = await written([plan]);
    const spine = 12 * 0.1 + 2 * 2.5;
    const face = coverMarks(b.format, b, 'cover-front').face;
    const sheet = { w: 2 * (face.w + 15) + spine, h: face.h + 30 };
    const [media, bleed, trim] = [page.getMediaBox(), page.getBleedBox(), page.getTrimBox()].map(mm);
    closeMm(trim.w, sheet.w);
    closeMm(trim.h, sheet.h);
    expect(bleed).toEqual(trim);
    closeMm(media.w, sheet.w + 2 * MARK_ROOM_MM);
    expect(contains(media, bleed)).toBe(true);
  });

  it('is made of the spine’s colour, the spine at its own width on it, then the back and front covers', () => {
    const b = book(24);
    const plan = hardCover(b);
    const room = MARK_ROOM_MM;
    const back = coverMarks(b.format, b, 'cover-back').surface;
    const spine = 12 * 0.1 + 2 * 2.5;
    expect(plan.fills).toEqual([{ box: { x: room + back.w, y: room, w: spine, h: plan.trim!.h }, color: '#3366cc' }]);
    expect(sources(plan)).toEqual(['spine', 25, 0]);
    const [drawn, c4, c1] = plan.pictures.map(p => p.box);
    const own = spineWidthMm(sheetCount(24), COVER_GEOMETRY);
    closeMm(drawn.w, own);
    closeMm(drawn.x + drawn.w / 2, room + back.w + spine / 2);
    closeMm(drawn.y, room + 15);
    expect(c4).toEqual({ x: room, y: room, ...back });
    closeMm(c1.x, room + back.w + spine);
    closeMm(c1.x + c1.w, plan.trim!.x + plan.trim!.w);
  });

  it('24 then 48 interior pages: the spine 12 sheets wider, the rest unchanged', () => {
    const thin = hardCover(book(24)),
      thick = hardCover(book(48));
    closeMm(thick.size.w - thin.size.w, 12 * 0.1);
    closeMm(thick.fills![0].box.w - thin.fills![0].box.w, 12 * 0.1);
    expect(thick.pictures[1].box).toEqual(thin.pictures[1].box);
    expect({ ...thick.pictures[2].box, x: 0 }).toEqual({ ...thin.pictures[2].box, x: 0 });
    expect(thick.size.h).toBe(thin.size.h);
  });

  it('draws its fold marks outside the sheet — six across, two along —, none when not asked', () => {
    const plan = hardCover(book(24));
    const s = plan.trim!;
    expect(plan.marks).toHaveLength(2 * 6 + 2 * 2);
    for (const l of plan.marks) {
      const ys = [l.y1, l.y2],
        xs = [l.x1, l.x2];
      const above = ys.every(y => y <= s.y) || ys.every(y => y >= s.y + s.h);
      const beside = xs.every(x => x <= s.x) || xs.every(x => x >= s.x + s.w);
      expect(above || beside).toBe(true);
    }
    expect(hardCover(book(24), { ...options, marks: false })).toMatchObject({
      marks: [],
      size: { w: s.w, h: s.h },
    });
  });
});
