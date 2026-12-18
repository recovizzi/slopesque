// The binding (D-17, F-040b, F-065b, F-069c): the covers laid on the other surface and back again, losslessly; the
// skeleton's covers « à vérifier »; a soft book's pages four to a sheet, and too thick to staple.
import { addLayer, coverBox, FULL_PROFILE, makeImage } from '@slopesque/draw';
import { describe, expect, it } from 'vitest';
import {
  coversMove,
  fillSheets,
  pagesToFill,
  rebindBook,
  rebindPage,
  sameBinding,
  SADDLE_MAX_PAGES,
  tooThickToStaple,
} from './binding.js';
import { bookIssues } from './book-rules.js';
import { insertBlank, removePage } from './structure.js';
import { coverMarks, pageGeometry, pageSurfacePx, surfacePx } from './geometry.js';
import { perfectBook, stapledBook, squareBook } from './fixtures.js';
import type { Book } from './schema/book.js';
import type { Binding } from './schema/format.js';
import type { Page } from './schema/page.js';
import { json, withPicture } from './test-support.js';
import { px } from './units.js';

const SOFT: Binding = { kind: 'stapled', finish: 'paper' };
const HARD: Binding = { kind: 'hardcover' };
const A = 'a'.repeat(64);

/** The page with a picture pinned at the bottom covering its surface (« Remplir la page »), then a small one. */
function dressed(page: Page): Page {
  const d0 = page.draw;
  const doc = { ...d0, assets: { ...d0.assets, [A]: { mime: 'image/webp', w: 400, h: 300, bytes: 100 } } };
  const layer = makeImage(doc, { asset: A, w: 400, h: 300 }, { x: 0, y: 0 });
  const r = addLayer(doc, { ...layer, name: 'Fond', pin: 'bottom' }, FULL_PROFILE);
  if (!r.ok) throw new Error('refused');
  const { width: w, height: h } = r.doc.canvas;
  const covered = coverBox(r.doc, layer.id, { x: 0, y: 0, w, h });
  return withPicture({ ...page, draw: covered }, 'b'.repeat(64));
}

const bound = (book: Book, binding: Binding): Book => ({ ...book, binding });

describe('rebindPage', () => {
  it('lays a hard cover on a soft one’s surface: a page and its bleed, everything moved alike', () => {
    const { book, pages } = squareBook();
    const front = dressed(pages[0]);
    const soft = rebindPage(front, book, SOFT);
    expect({ w: soft.draw.canvas.width, h: soft.draw.canvas.height }).toEqual(
      surfacePx(pageGeometry(book.format, 'left').surface),
    );
    expect(soft.history).toBeNull();
    // the small picture keeps its place against the page's top edge and its spine's edge (the front cover's left)
    const at = (p: Page) => p.draw.layers[1].t;
    const hard = coverMarks(book.format, book, 'cover-front').face;
    const shift = {
      x: Math.round(px(book.format.bleedMm - hard.x)),
      y: Math.round(px(book.format.bleedMm - hard.y - book.cover.overhangMm)),
    };
    expect(at(soft).x - at(front).x).toBe(shift.x);
    expect(at(soft).y - at(front).y).toBe(shift.y);
    // the background covers the new surface
    const bg = soft.draw.layers[0];
    expect(bg.t.x).toBeCloseTo(soft.draw.canvas.width / 2);
    expect(bg.t.y).toBeCloseTo(soft.draw.canvas.height / 2);
  });

  it('binds back to the same drawings, both covers, both ways', () => {
    const { book, pages } = squareBook();
    for (const page of [dressed(pages[0]), dressed(pages.at(-1)!)]) {
      const there = rebindPage(page, book, SOFT);
      expect(rebindPage(there, bound(book, SOFT), HARD)).toEqual({ ...page, history: null });
    }
    const s = stapledBook();
    for (const page of [dressed(s.pages[0]), dressed(s.pages.at(-1)!)]) {
      const there = rebindPage(page, s.book, HARD);
      expect(there.draw.canvas.width).toBe(pageSurfacePx(s.book.format, bound(s.book, HARD), page.role).w);
      expect(rebindPage(there, bound(s.book, HARD), SOFT)).toEqual({ ...page, history: null });
    }
  });

  it('leaves an interior page, and a cover already of that surface, as they are', () => {
    const { book, pages } = squareBook();
    expect(rebindPage(pages[1], book, SOFT)).toBe(pages[1]);
    expect(rebindPage(pages[0], book, HARD)).toBe(pages[0]);
    const s = stapledBook();
    expect(rebindPage(s.pages[0], s.book, { kind: 'stapled', finish: 'paper' })).toBe(s.pages[0]);
  });
});

describe('rebindBook', () => {
  it('changes the binding and marks the two covers « à vérifier »; a finish alone marks nothing', () => {
    const { book } = squareBook();
    const soft = rebindBook(book, SOFT);
    expect(soft.binding).toEqual(SOFT);
    expect(soft.pages.map(p => p.review)).toEqual(book.pages.map(p => p.role.startsWith('cover')));
    expect(soft.cover).toEqual(book.cover);
    expect(soft.spine).toEqual(book.spine);
    expect(rebindBook(book, HARD)).toBe(book);
    const printed = rebindBook(soft, { kind: 'stapled', finish: 'print' });
    expect(printed.binding).toEqual({ kind: 'stapled', finish: 'print' });
    expect(printed.pages).toBe(soft.pages);
  });
  it('tells bindings apart by their kind and finish', () => {
    expect(sameBinding(HARD, { kind: 'hardcover' })).toBe(true);
    expect(sameBinding(SOFT, { kind: 'stapled', finish: 'paper' })).toBe(true);
    expect(sameBinding(SOFT, { kind: 'stapled', finish: 'print' })).toBe(false);
    expect(sameBinding(SOFT, HARD)).toBe(false);
  });
});

describe('a soft book’s sheets', () => {
  it('want a multiple of 4 interior pages: the pages that fill them; a hard book wants none', () => {
    const { book } = stapledBook();
    expect(pagesToFill(book)).toBe(0);
    const six = insertBlank(insertBlank(book, 1).book, 1).book;
    expect(six.pages.length - 2).toBe(6);
    expect(pagesToFill(six)).toBe(2);
    expect(pagesToFill(bound(six, HARD))).toBe(0);
  });
  it('are filled by « Ajouter 2 pages »: blank pages at the end, a blank page added before kept last', () => {
    const { book } = stapledBook();
    expect(fillSheets(book)).toEqual({ book, added: [], removed: [] });
    const six = insertBlank(insertBlank(book, 1).book, 1).book;
    const c = fillSheets(six);
    expect(c.book.pages.length - 2).toBe(8);
    expect(c.added.map(p => c.book.pages.findIndex(r => r.id === p.id))).toEqual([7, 8]);
    expect(pagesToFill(c.book)).toBe(0);
    const five = removePage(six, 1).book; // odd: a blank page added at its end
    expect(five.pages.at(-2)!.role).toBe('filler');
    const f = fillSheets(five);
    expect(f.book.pages.length - 2).toBe(8);
    expect(bookIssues(f.book)).toEqual([]);
    expect(f.removed).toEqual([five.pages.at(-2)!.id]);
    expect(f.added.every(p => f.book.pages.some(r => r.id === p.id))).toBe(true);
  });
  it(`are too many to staple past ${SADDLE_MAX_PAGES} interior pages`, () => {
    let { book } = stapledBook();
    while (book.pages.length - 2 <= SADDLE_MAX_PAGES) book = insertBlank(book, 1).book;
    expect(tooThickToStaple(book)).toBe(true);
    expect(tooThickToStaple(bound(book, HARD))).toBe(false);
    expect(tooThickToStaple(stapledBook().book)).toBe(false);
  });
});

describe('the three bindings', () => {
  const PERFECT: Binding = { kind: 'perfectBound', finish: 'print' };
  it('round-trips the covers’ drawings across hard, stapled and perfect bound, losslessly', () => {
    const { book, pages } = squareBook();
    for (const page of [dressed(pages[0]), dressed(pages.at(-1)!)]) {
      // hard → perfect → stapled → hard, and hard → stapled → perfect → hard
      for (const path of [
        [PERFECT, SOFT, HARD],
        [SOFT, PERFECT, HARD],
      ]) {
        let at = page,
          was: Binding = HARD;
        for (const to of path) {
          at = rebindPage(at, bound(book, was), to);
          was = to;
        }
        expect(at).toEqual({ ...page, history: null });
      }
      // the two soft bindings share their covers’ surface: nothing moves between them
      const soft = rebindPage(page, book, SOFT);
      expect(rebindPage(soft, bound(book, SOFT), PERFECT)).toBe(soft);
    }
  });
  it('marks the covers « à vérifier » only when their surface changes; keeps the board and the spine settings', () => {
    const { book } = squareBook();
    const perfect = rebindBook(book, PERFECT);
    expect(perfect.pages.map(p => p.review)).toEqual(book.pages.map(p => p.role.startsWith('cover')));
    expect([perfect.cover, perfect.spine]).toEqual([book.cover, book.spine]);
    const { book: soft } = stapledBook();
    expect(rebindBook(soft, PERFECT).pages).toBe(soft.pages);
    expect(coversMove(SOFT, PERFECT)).toBe(false);
    expect(coversMove(HARD, PERFECT)).toBe(true);
    expect(sameBinding(PERFECT, { kind: 'perfectBound', finish: 'print' })).toBe(true);
    expect(sameBinding(PERFECT, { kind: 'stapled', finish: 'print' })).toBe(false);
  });
  it('wants no multiple of 4 nor a staple’s limit of a perfect bound book', () => {
    const { book } = perfectBook(SADDLE_MAX_PAGES + 6);
    expect(pagesToFill(book)).toBe(0);
    expect(tooThickToStaple(book)).toBe(false);
    expect(pagesToFill(perfectBook(6).book)).toBe(0);
  });
});

describe('a soft book', () => {
  it('has its covers drawn at a page’s size, and stays valid as JSON', () => {
    const { book, pages } = stapledBook();
    for (const p of pages) expect([p.draw.canvas.width, p.draw.canvas.height]).toEqual([2622, 2622]);
    expect(json(book).binding).toEqual({ kind: 'stapled', finish: 'print' });
  });
});
