// The marks of a page in the editor (F-057, F-068, F-095) and the page's profile (F-081…F-085c, F-083).
import { describe, expect, it } from 'vitest';
import { backgroundOf, copyBackground } from './background.js';
import { stapledBook, squareBook } from './fixtures.js';
import { pageMarks, trimBoxPx } from './marks.js';
import { BOOK_PAGE_PROFILE } from './page/profile.js';
import { setPin } from '@slopesque/draw';
import { book, pages, withPicture } from './test-support.js';
import { px } from './units.js';

describe('the marks of a page', () => {
  it('an interior page: its trim, its safe zone, its bleed on four edges, the binding shaded on its side', () => {
    const b = book();
    const m = pageMarks(b, 1);
    const trim = m.lines.filter(l => l.kind === 'trim').map(l => l.at);
    [px(3), px(219), px(3), px(219)].forEach((at, i) => expect(trim[i]).toBeCloseTo(at));
    expect(m.lines.filter(l => l.kind === 'safe')[0].at).toBeCloseTo(px(3 + 8));
    expect(m.zones.filter(z => z.kind === 'bleed')).toHaveLength(4);
    const gutter = (i: number) => pageMarks(b, i).zones.find(z => z.kind === 'gutter')!.rect;
    expect(gutter(1).x).toBeCloseTo(px(3));
    expect(gutter(2).x + gutter(2).w).toBeCloseTo(px(219));
  });

  it('a cover: its board, its fold, its safe zone, its wrap and its hinge', () => {
    const b = book();
    const m = pageMarks(b, 0);
    expect(new Set(m.lines.map(l => l.kind))).toEqual(new Set(['trim', 'fold', 'safe']));
    expect(m.zones.map(z => z.kind)).toContain('hinge');
    expect(m.zones.filter(z => z.kind === 'wrap').length).toBeGreaterThan(0);
    expect(trimBoxPx(b, 0).w).toBeCloseTo(px(216 + 3.5));
  });
});

describe('the profile of a page', () => {
  it('every tool but « Toile et format », no animation nor composition, 10 layers, the arrows by the mm', () => {
    expect(BOOK_PAGE_PROFILE.tools).not.toContain('canvas');
    expect(BOOK_PAGE_PROFILE.tools).toContain('brush');
    expect(BOOK_PAGE_PROFILE.tools).toContain('insert');
    expect(BOOK_PAGE_PROFILE.animation).toBeNull();
    expect(BOOK_PAGE_PROFILE.comp).toBeNull();
    expect(BOOK_PAGE_PROFILE.imports.animated).toBe(false);
    expect(BOOK_PAGE_PROFILE.limits.layers).toBe(10);
    expect(BOOK_PAGE_PROFILE.nudge).toEqual({ step: px(1), far: px(10), unit: { name: 'mm', px: px(1) } });
    expect(BOOK_PAGE_PROFILE.rich).toEqual({ fit: true, valign: true });
  });
});

describe('a page’s background', () => {
  it('copied with its pinned picture to a page of the same size, not to a cover', () => {
    const [cover, one, two] = pages();
    const blue = { ...one, draw: { ...one.draw, canvas: { ...one.draw.canvas, background: '#88ccffff' } } };
    const copied = copyBackground(blue, two);
    expect(backgroundOf(copied).color).toBe('#88ccffff');
    expect(copyBackground(blue, cover)).toBe(cover);
  });

  it('its picture layer in place of theirs, a copy with its own id and its picture’s record', () => {
    const [, one, two] = pages();
    const pictured = withPicture(one, 'c'.repeat(64));
    const source = { ...pictured, draw: setPin(pictured.draw, pictured.draw.layers[0].id, 'bottom') };
    const copied = copyBackground(source, two);
    const layer = backgroundOf(copied).layer!;
    expect(layer.pin).toBe('bottom');
    expect(layer.id).not.toBe(source.draw.layers[0].id);
    expect(copied.draw.assets['c'.repeat(64)]).toEqual(source.draw.assets['c'.repeat(64)]);
    const bare = { ...one, draw: { ...one.draw, layers: [] } };
    expect(backgroundOf(copyBackground(bare, copied)).layer).toBeNull();
  });
});

describe('the marks of a soft book’s page', () => {
  it('are a page’s: trim, safety zone, bleed, the binding’s shade; no wrap, fold nor hinge', () => {
    const { book } = stapledBook();
    const hard = squareBook().book;
    const last = book.pages.length - 1;
    for (const [i, spine] of [
      [0, 'left'],
      [last, 'right'],
    ] as const) {
      const m = pageMarks(book, i);
      expect(new Set(m.lines.map(l => l.kind))).toEqual(new Set(['trim', 'safe']));
      expect(new Set(m.zones.map(z => z.kind))).toEqual(new Set(['bleed', 'gutter']));
      const gutter = m.zones.find(z => z.kind === 'gutter')!.rect;
      const trim = trimBoxPx(book, i);
      expect(spine === 'left' ? gutter.x : gutter.x + gutter.w).toBeCloseTo(
        spine === 'left' ? trim.x : trim.x + trim.w,
      );
    }
    expect(pageMarks(hard, 0).zones.some(z => z.kind === 'hinge')).toBe(true);
  });
});
