// The spreads (F-052, F-065): C1 alone on the right, 1 on the right, 2 | 3…, the last interior page on the left, C4
// alone on the left; the « Page texte » zone at the margins, wider on the binding's side.
import { describe, expect, it } from 'vitest';
import { createBook } from './create.js';
import { makeFormat } from './geometry.js';
import { pageIssues } from './page/rules.js';
import type { PageRef } from './schema/page.js';
import { pageLabel, spreadFaces, spreadOf, spreadPages, spreadsOf } from './spreads.js';
import { adjustMainText, mainZoneMm, mainZonePx, withMainText, zoneMarginOf } from './page/text.js';
import { px } from './units.js';

const refs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: String(i) }) as PageRef);

describe('the spreads of a book', () => {
  it('of 12 interior pages: C1, 1, 2|3 … 10|11, 12, C4', () => {
    expect(spreadsOf(refs(14))).toEqual([
      { left: null, right: 0 },
      { left: null, right: 1 },
      { left: 2, right: 3 },
      { left: 4, right: 5 },
      { left: 6, right: 7 },
      { left: 8, right: 9 },
      { left: 10, right: 11 },
      { left: 12, right: null },
      { left: 13, right: null },
    ]);
  });

  it('of the 4 pages at least, and of a page’s spread', () => {
    const p = refs(6);
    expect(spreadsOf(p)).toEqual([
      { left: null, right: 0 },
      { left: null, right: 1 },
      { left: 2, right: 3 },
      { left: 4, right: null },
      { left: 5, right: null },
    ]);
    expect(spreadOf(p, 3)).toBe(2);
    expect(spreadPages(p, 2)).toEqual([2, 3]);
    expect(spreadPages(p, 0)).toEqual([0]);
    expect([0, 1, 4, 5].map(i => pageLabel(p, i))).toEqual(['C1', '1', '4', 'C4']);
  });

  it('even pages on the left, odd ones on the right', () => {
    for (const s of spreadsOf(refs(26))) {
      if (s.left !== null && s.left > 0 && s.left < 25) expect(s.left % 2).toBe(0);
      if (s.right !== null && s.right > 0) expect(s.right % 2).toBe(1);
    }
  });

  it('seen flat: the covers alone, the endpapers facing the first and the last interior pages', () => {
    const page = (index: number) => ({ kind: 'page', index });
    const endpaper = { kind: 'endpaper' };
    expect(spreadFaces(refs(6))).toEqual([
      { left: null, right: page(0) },
      { left: endpaper, right: page(1) },
      { left: page(2), right: page(3) },
      { left: page(4), right: endpaper },
      { left: page(5), right: null },
    ]);
  });
});

describe('the « Page texte » zone', () => {
  const format = makeFormat('square', 'screen');

  it('narrow is the safety zone; normal and wide go further in', () => {
    const narrow = mainZoneMm(format, 1, 'narrow');
    expect(narrow).toEqual({ x: 3 + 8, y: 3 + 5, w: 216 - 13, h: 216 - 10 });
    const wide = mainZoneMm(format, 1, 'wide');
    expect(wide.x).toBe(narrow.x + 14);
    expect(wide.w).toBe(narrow.w - 28);
  });

  it('wider on the binding’s side, which changes side between left and right pages', () => {
    const right = mainZoneMm(format, 3);
    const left = mainZoneMm(format, 4);
    expect(right.x - 3).toBe(8 + 6);
    expect(3 + 216 - (left.x + left.w)).toBe(8 + 6);
    expect(left.x - 3).toBe(5 + 6);
  });

  it('in pixels: its size and centre; a size is read back as its preset', () => {
    const z = mainZonePx(format, 1, 'normal');
    const mm = mainZoneMm(format, 1, 'normal');
    expect(z.w).toBe(Math.round(px(mm.w)));
    expect(z.x).toBeCloseTo(px(mm.x + mm.w / 2));
    expect(zoneMarginOf(format, 1, z)).toBe('normal');
    expect(zoneMarginOf(format, 1, { w: 10, h: 10 })).toBeNull();
  });
});

describe('a « Page texte »', () => {
  it('its main text: an empty rich layer in the zone, important, once', () => {
    const { book, pages } = createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: 4 });
    const page = withMainText(pages[1], book.format, 1);
    const z = mainZonePx(book.format, 1);
    const layer = page.draw.layers.at(-1);
    expect(layer).toMatchObject({ kind: 'rich', w: z.w, h: z.h, t: { x: z.x, y: z.y }, locked: true });
    expect(page.mainText).toBe(layer?.id);
    expect(page.important).toEqual([layer?.id]);
    expect(pageIssues(page, book)).toEqual([]);
    expect(withMainText(page, book.format, 1)).toBe(page);
  });

  it('laid again at the new margins, at the preset it was, locked still', () => {
    const { book, pages } = createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: 4 });
    const page = withMainText(pages[1], book.format, 1, 'wide');
    const print = makeFormat('square', 'print');
    const moved = adjustMainText(page, book.format, print, 1);
    const z = mainZonePx(print, 1, 'wide');
    expect(moved.draw.layers.at(-1)).toMatchObject({ w: z.w, h: z.h, t: { x: z.x, y: z.y }, locked: true });
    expect(adjustMainText(pages[1], book.format, print, 1)).toBe(pages[1]);
  });
});
