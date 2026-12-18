// The invariants of spec § 5.4 and their repair.
import { describe, expect, it } from 'vitest';
import { bookIssues, interiorOf, repairBook } from './book-rules.js';
import { pageIssues, repairPage, MAX_PAGE_LAYERS } from './page/rules.js';
import { makeFormat } from './geometry.js';
import { blankDrawing } from './draw-seam.js';
import { makeComp, makeInk, makeShape } from '@slopesque/draw';
import type { Book } from './schema/book.js';
import type { Page, PageRole } from './schema/page.js';
import { book, json, pages, sound } from './test-support.js';

const withRoles = (b: Book, roles: PageRole[]): Book => ({
  ...b,
  pages: b.pages.map((p, i) => ({ ...p, role: roles[i] })),
});

describe('the skeleton', () => {
  it('has no issue on a new book', () => expect(bookIssues(book())).toEqual([]));
  it('wants the covers at the ends', () => {
    const b = book();
    const roles = b.pages.map(p => p.role);
    expect(bookIssues(withRoles(b, ['interior', ...roles.slice(1)]))).toContain('pages[0]: not the front cover');
    expect(bookIssues(withRoles(b, [...roles.slice(0, -1), 'interior']))).toContain('pages[last]: not the back cover');
  });
  it('wants no cover inside', () => {
    const roles = book().pages.map(p => p.role);
    roles[2] = 'cover-back';
    expect(bookIssues(withRoles(book(), roles))).toContain('pages[2]: a cover inside the book');
  });
  it('wants an even number of interior pages', () => {
    const b = book();
    const odd = { ...b, pages: b.pages.filter((_, i) => i !== 2) };
    expect(bookIssues(odd)).toContain('pages: an odd number of interior pages');
    expect(interiorOf(b.pages)).toHaveLength(4);
  });
  it('allows one filler, last', () => {
    const b = book();
    const last = b.pages.length - 2;
    const roles = b.pages.map(p => p.role);
    roles[last] = 'filler';
    expect(bookIssues(withRoles(b, roles))).toEqual([]);
    roles[last - 1] = 'filler';
    expect(bookIssues(withRoles(b, roles))).toContain(`pages[${last - 1}]: a filler that is not last`);
  });
  it('wants the format its shape and profile give', () => {
    const b = book();
    expect(bookIssues({ ...b, format: { ...b.format, bleedMm: 5 } })).toContain(
      'format: not the one its shape and profile give',
    );
    expect(bookIssues({ ...b, format: makeFormat('square', 'print') })).toEqual([]);
  });
  it('wants unique page ids and a last edited page that exists', () => {
    const b = book();
    expect(bookIssues({ ...b, pages: [...b.pages, b.pages[1]] })).toContain('pages: duplicate ids');
    expect(bookIssues({ ...b, lastEditedPageId: sound('effect').id })).toContain('lastEditedPageId: no such page');
  });
  it('wants two covers at least', () => expect(bookIssues({ ...book(), pages: [] })).toHaveLength(1));
});

describe('repair of the skeleton', () => {
  it('leaves a valid book as it is', () => expect(repairBook(book())).toEqual(book()));
  it('puts the roles right by position', () => {
    const b = book();
    const wrong = withRoles(
      b,
      b.pages.map((_, i) => (i === 0 ? 'interior' : i === b.pages.length - 1 ? 'filler' : 'cover-front')),
    );
    const fixed = repairBook(wrong);
    expect(fixed.pages.map(p => p.role)).toEqual([
      'cover-front',
      'interior',
      'interior',
      'interior',
      'interior',
      'cover-back',
    ]);
    expect(bookIssues(fixed)).toEqual([]);
  });
  it('keeps one filler, the last, and makes the others pages', () => {
    const b = book();
    const fixed = repairBook(withRoles(b, ['cover-front', 'filler', 'filler', 'interior', 'filler', 'cover-back']));
    expect(fixed.pages.map(p => p.role)).toEqual([
      'cover-front',
      'interior',
      'interior',
      'interior',
      'filler',
      'cover-back',
    ]);
  });
  it('makes the format the one its shape and profile give', () => {
    const b = book();
    expect(
      repairBook({ ...b, format: { ...b.format, trimMm: { w: 1, h: 1 }, safeMm: { outer: 0, inner: 0 } } }).format,
    ).toEqual(b.format);
  });
  it('takes the first interior page when the last edited one is gone', () => {
    const b = book();
    expect(repairBook({ ...b, lastEditedPageId: sound('effect').id }).lastEditedPageId).toBe(b.pages[1].id);
  });
  it('cannot give a missing page: an odd book stays odd', () => {
    const b = book();
    const odd = repairBook({ ...b, pages: b.pages.filter((_, i) => i !== 2) });
    expect(bookIssues(odd)).toContain('pages: an odd number of interior pages');
  });
});

describe('a page in its book', () => {
  const b = book();
  const [cover, p1] = pages();
  const rich = (page: Page, id: string): Page => ({
    ...page,
    draw: { ...page.draw, layers: [{ ...(page.draw.layers[0] ?? shape(page)), id }] },
  });
  const shape = (page: Page) =>
    makeShape(page.draw, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  it('has no issue when new', () => {
    for (const page of pages()) expect(pageIssues(page, b)).toEqual([]);
  });
  it('is the size its role gives', () => {
    const small = blankDrawing({ w: 2551, h: 2551 }, null);
    expect(pageIssues({ ...p1, draw: small }, b)).toEqual(['draw: 2551 × 2551 px, a interior page is 2622 × 2622']);
    expect(pageIssues({ ...cover, draw: p1.draw }, b)).toEqual([
      'draw: 2622 × 2622 px, a cover-front page is 2770 × 2988',
    ]);
  });
  it('belongs to the book, in its role', () => {
    expect(pageIssues({ ...p1, id: b.lastEditedPageId.slice(0, 25) + 'Z' }, b)).toContain('id: not a page of the book');
    expect(pageIssues({ ...p1, role: 'filler' }, b).some(i => i.startsWith('role:'))).toBe(true);
  });
  it('has at most ten layers', () => {
    const many = {
      ...p1,
      draw: {
        ...p1.draw,
        layers: Array.from({ length: MAX_PAGE_LAYERS + 1 }, (_, i) => ({ ...shape(p1), id: `l${i}` })),
      },
    };
    expect(pageIssues(many, b).some(i => i.includes('11 layers'))).toBe(true);
    const ten = { ...p1, draw: { ...p1.draw, layers: many.draw.layers.slice(0, MAX_PAGE_LAYERS) } };
    expect(pageIssues(ten, b)).toEqual([]);
  });
  it('has no animation and no composition', () => {
    const issue = 'draw: no animation, no composition on a page';
    expect(pageIssues({ ...p1, draw: { ...p1.draw, timeline: { frames: [{ id: 'f', ms: 100 }] } } }, b)).toContain(
      issue,
    );
    const ink = makeInk(p1.draw, { x: 100, y: 100 });
    const key = (frame: string) => ({
      frame,
      pose: { kind: 'ink' as const, t: ink.t, opacity: 1 },
      ease: 'smooth' as const,
      spin: 'cw' as const,
      turns: 0,
    });
    const moving = { ...ink, motion: { keys: [key('a'), key('b')] } };
    expect(pageIssues({ ...p1, draw: { ...p1.draw, layers: [moving] } }, b)).toContain(issue);
    const comp = makeComp(p1.draw, { layers: [], timeline: { frames: [{ id: 'f', ms: 100 }] }, playback: 'loop' });
    expect(pageIssues({ ...p1, draw: { ...p1.draw, layers: [comp] } }, b)).toContain(issue);
  });
  it('names, as its main text, a rich layer only', () => {
    const page = rich(p1, 'L1');
    expect(pageIssues({ ...page, mainText: 'L1' }, b)).toContain('mainText: not a rich text layer of the page');
    expect(pageIssues({ ...page, mainText: 'nope' }, b)).toContain('mainText: not a rich text layer of the page');
  });
  it('lists as important layers it has', () => {
    const page = rich(p1, 'L1');
    expect(pageIssues({ ...page, important: ['L1'] }, b)).toEqual([]);
    expect(pageIssues({ ...page, important: ['L2'] }, b)).toContain('important: no layer L2');
    expect(pageIssues({ ...page, important: ['L1', 'L1'] }, b)).toContain('important: duplicate ids');
  });
  it('is repaired: a missing or duplicated reference goes', () => {
    const page = rich(p1, 'L1');
    const fixed = repairPage({ ...page, mainText: 'L1', important: ['L1', 'L1', 'L9'] });
    expect(fixed.mainText).toBeNull();
    expect(fixed.important).toEqual(['L1']);
    expect(pageIssues(fixed, b)).toEqual([]);
    expect(repairPage(page)).toEqual(page);
  });
  it('is checked on a copy that went through JSON', () => expect(pageIssues(json(p1), b)).toEqual([]));
});
