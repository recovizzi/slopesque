import { describe, expect, it } from 'vitest';
import {
  BLEED_MM,
  COVER_GEOMETRY,
  coverMarks,
  hasSpine,
  isCover,
  isSoft,
  isStapled,
  makeFormat,
  MIN_BLOCK_MM,
  pageGeometry,
  pageSurfacePx,
  placeMarks,
  placeOf,
  placeSpineSide,
  PERFECT_COVER_MM,
  PERFECT_HINGE_MM,
  PERFECT_MIN_PAGES,
  PERFECT_PAGE_MM,
  perfectSpineMm,
  SAFE_MM,
  sheetCount,
  spineSideOf,
  SPINE_TEXT_MIN_MM,
  spineWidthMm,
  TRIM_MM,
} from './geometry.js';
import { perfectBook, stapledBook, squareBook } from './fixtures.js';
import { pageMarks } from './marks.js';
import { FormatSchema } from './schema/format.js';
import { HARDCOVER } from './schema/format.js';

const HARD = { binding: HARDCOVER, cover: COVER_GEOMETRY };

describe('formats', () => {
  it('has the three sizes in millimetres', () => {
    expect(TRIM_MM).toEqual({
      square: { w: 216, h: 216 },
      portrait: { w: 203, h: 254 },
      landscape: { w: 254, h: 203 },
    });
  });
  it('has the two margin profiles', () => {
    expect(SAFE_MM).toEqual({ screen: { outer: 5, inner: 8 }, print: { outer: 10, inner: 13 } });
    expect(makeFormat('square', 'print')).toEqual({
      shape: 'square',
      trimMm: { w: 216, h: 216 },
      bleedMm: 3,
      marginProfile: 'print',
      safeMm: { outer: 10, inner: 13 },
    });
  });
  it('makes formats the schema accepts', () => {
    for (const shape of ['square', 'portrait', 'landscape'] as const)
      for (const p of ['screen', 'print'] as const)
        expect(FormatSchema.safeParse(makeFormat(shape, p)).success).toBe(true);
  });
  it('does not share its tables with the formats it makes', () => {
    const f = makeFormat('square', 'screen');
    f.trimMm.w = 1;
    expect(TRIM_MM.square.w).toBe(216);
  });
  it('has the cover geometry of the spec', () => {
    expect(COVER_GEOMETRY).toEqual({ overhangMm: 3.5, wrapMm: 15, hingeMm: 8, boardMm: 2.5 });
  });
});

describe('page geometry', () => {
  const format = makeFormat('portrait', 'screen');
  it('adds the bleed on the four edges', () => {
    const g = pageGeometry(format, 'left');
    expect(g.surface).toEqual({ w: 203 + 2 * BLEED_MM, h: 254 + 2 * BLEED_MM });
    expect(g.trim).toEqual({ x: 3, y: 3, w: 203, h: 254 });
  });
  it('puts the larger safety margin on the binding side', () => {
    const odd = pageGeometry(format, spineSideOf(1)).safe;
    expect(odd).toEqual({ x: 3 + 8, y: 3 + 5, w: 203 - 8 - 5, h: 254 - 10 });
    const even = pageGeometry(format, spineSideOf(2)).safe;
    expect(even).toEqual({ x: 3 + 5, y: 3 + 5, w: 203 - 5 - 8, h: 254 - 10 });
  });
  it('has the odd pages on the right of the spread', () => {
    expect([1, 2, 3, 4].map(spineSideOf)).toEqual(['left', 'right', 'left', 'right']);
  });
  it('is in pixels at 300 dpi', () => {
    expect(pageSurfacePx(format, HARD, 'interior')).toEqual({ w: 2469, h: 3071 });
    expect(pageSurfacePx(format, HARD, 'filler')).toEqual(pageSurfacePx(format, HARD, 'interior'));
  });
});

describe('cover geometry', () => {
  const format = makeFormat('square', 'print');
  const front = coverMarks(format, HARD, 'cover-front');
  const back = coverMarks(format, HARD, 'cover-back');
  it('is the board and a wrap on its three free edges', () => {
    expect(front.face).toEqual({ x: 0, y: 15, w: 219.5, h: 223 });
    expect(front.surface).toEqual({ w: 234.5, h: 253 });
  });
  it('is the same size front and back, mirrored', () => {
    expect(back.surface).toEqual(front.surface);
    expect(back.face).toEqual({ x: 15, y: 15, w: 219.5, h: 223 });
    expect(back.hinge).toEqual({ x: 15 + 219.5 - 8, y: 15, w: 8, h: 223 });
    expect(front.hinge).toEqual({ x: 0, y: 15, w: 8, h: 223 });
  });
  it('folds a board thickness past the face on the free edges only', () => {
    expect(front.fold).toEqual({ x: 0, y: 12.5, w: 222, h: 228 });
    expect(back.fold).toEqual({ x: 12.5, y: 12.5, w: 222, h: 228 });
  });
  it('keeps the safety zone inside the board, off the hinge', () => {
    expect(front.safe).toEqual({ x: 13, y: 25, w: 219.5 - 13 - 10, h: 223 - 20 });
    expect(front.safe.x).toBeGreaterThanOrEqual(front.hinge!.x + front.hinge!.w);
    expect(back.safe.x + back.safe.w).toBeLessThanOrEqual(back.hinge!.x);
    for (const m of [front, back]) {
      expect(m.face.x + m.face.w).toBeLessThanOrEqual(m.surface.w + 1e-9);
      expect(m.fold!.y).toBeGreaterThanOrEqual(0);
    }
  });
  it('gives the drawing size of a cover in pixels', () => {
    expect(pageSurfacePx(format, HARD, 'cover-front')).toEqual({ w: 2770, h: 2988 });
    expect(pageSurfacePx(format, HARD, 'cover-back')).toEqual({ w: 2770, h: 2988 });
  });
});

describe('the spine', () => {
  it('counts a sheet for two pages', () => {
    expect([0, 1, 2, 5, 6].map(sheetCount)).toEqual([0, 1, 1, 3, 3]);
  });
  it('is the two boards, the block and the gap', () => {
    expect(spineWidthMm(40, COVER_GEOMETRY)).toBeCloseTo(5 + 4.8 + 0.5, 9);
  });
  it('is 7 mm for 14 pages, as the spec says', () => {
    expect(spineWidthMm(sheetCount(14), COVER_GEOMETRY)).toBeCloseTo(7, 9);
  });
  it('never has a block thinner than the minimum', () => {
    expect(spineWidthMm(1, COVER_GEOMETRY)).toBeCloseTo(5 + MIN_BLOCK_MM + 0.5, 9);
  });
  it('grows with the sheets', () => {
    expect(spineWidthMm(100, COVER_GEOMETRY)).toBeGreaterThan(spineWidthMm(50, COVER_GEOMETRY));
  });
});

describe('the bindings’ predicates', () => {
  const HARD_B = { kind: 'hardcover' } as const;
  const STAPLED = { kind: 'stapled', finish: 'print' } as const;
  const PERFECT = { kind: 'perfectBound', finish: 'paper' } as const;
  it('says soft, stapled and with a spine, from a binding or what carries one', () => {
    expect([HARD_B, STAPLED, PERFECT].map(b => [isSoft(b), isStapled(b), hasSpine(b)])).toEqual([
      [false, false, true],
      [true, true, false],
      [true, false, true],
    ]);
    expect(isSoft({ binding: PERFECT })).toBe(true);
    expect(hasSpine({ binding: STAPLED })).toBe(false);
  });
  it('gives a perfect bound spine from its interior pages and its cover (the research’s examples)', () => {
    const spines = [24, 32, 64, 74, 100, 200].map(n => Math.round(perfectSpineMm(n) * 100) / 100);
    expect(spines).toEqual([2.04, 2.52, 4.44, 5.04, 6.6, 12.6]);
    expect(perfectSpineMm(0)).toBeCloseTo(PERFECT_COVER_MM, 9);
    expect(PERFECT_PAGE_MM).toBeCloseTo(0.06, 9);
    expect([PERFECT_MIN_PAGES, SPINE_TEXT_MIN_MM]).toEqual([32, 5]);
    expect(perfectSpineMm(74)).toBeGreaterThanOrEqual(SPINE_TEXT_MIN_MM);
    expect(perfectSpineMm(72)).toBeLessThan(SPINE_TEXT_MIN_MM);
  });
});

describe('a soft book’s covers', () => {
  it('are a page’s: the cut and its bleed, its binding on the spine side, no fold nor hinge', () => {
    const { book } = stapledBook();
    const front = coverMarks(book.format, book, 'cover-front');
    const back = coverMarks(book.format, book, 'cover-back');
    const g = pageGeometry(book.format, 'left');
    expect(front).toEqual({ surface: g.surface, face: g.trim, safe: g.safe, fold: null, hinge: null });
    expect(back.safe).toEqual(pageGeometry(book.format, 'right').safe);
    expect(back.hinge).toBeNull();
  });
});

describe('a perfect bound book’s covers', () => {
  it('are drawn as a page, its comfort score along the spine in place of the gutter', () => {
    const { book, pages } = perfectBook(40);
    const front = coverMarks(book.format, book, 'cover-front');
    const g = pageGeometry(book.format, 'left');
    expect(front.surface).toEqual(g.surface);
    expect(front.hinge).toEqual({ x: g.trim.x, y: g.trim.y, w: PERFECT_HINGE_MM, h: g.trim.h });
    const back = coverMarks(book.format, book, 'cover-back');
    expect(back.hinge!.x + back.hinge!.w).toBeCloseTo(back.face.x + back.face.w, 9);
    const zones = pageMarks(book, 0).zones.map(z => z.kind);
    expect(zones).toContain('hinge');
    expect(zones).not.toContain('gutter');
    expect(pageMarks(stapledBook().book, 0).zones.map(z => z.kind)).toContain('gutter');
    expect(pageMarks(book, 1).zones.map(z => z.kind)).toContain('gutter');
    expect(pages[0].draw.canvas.width).toBe(pages[1].draw.canvas.width);
  });
});

describe('the places of a book', () => {
  const { book } = squareBook();
  const roles = book.pages.map(p => p.role);
  const last = roles.length - 1;
  it('tells a cover from the other pages', () => {
    const roles = ['cover-front', 'cover-back', 'interior', 'filler', undefined] as const;
    expect(roles.map(r => isCover(r))).toEqual([true, true, false, false, false]);
  });
  it('have the binding on the spine side: the front cover and an odd page on the left', () => {
    const sides = [0, 1, 2, last].map(i => placeSpineSide(placeOf(roles, i)));
    expect(sides).toEqual(['left', 'left', 'right', 'right']);
  });
  it('have their marks in a cover’s terms: a cover’s own, an interior page’s cut as its face', () => {
    expect(placeMarks(book.format, book, { role: 'cover-back' })).toEqual(coverMarks(book.format, book, 'cover-back'));
    const g = pageGeometry(book.format, 'right');
    expect(placeMarks(book.format, book, { role: 'interior', number: 2 })).toEqual({
      surface: g.surface,
      face: g.trim,
      safe: g.safe,
      fold: null,
      hinge: null,
    });
    const { book: soft } = stapledBook();
    expect(placeMarks(soft.format, soft, { role: 'cover-front' }).face).toEqual(pageGeometry(soft.format, 'left').trim);
  });
});
