import { describe, expect, it } from 'vitest';
import { bookIssues } from './book-rules.js';
import { blankPage, createBook } from './create.js';
import { bigBook, fixtureBook, landscapeBook, portraitBook, squareBook } from './fixtures.js';
import { pageSurfacePx } from './formats.js';
import { loadBook, loadPage, reconcilePages } from './load.js';
import { pageIssues } from './page-rules.js';
import { BookSchema } from './schema/book.js';
import { PageSchema } from './schema/page.js';
import { json } from './test-support.js';

describe('createBook', () => {
  const { book, pages } = createBook({ title: 'Pipo, le petit nuage', author: 'moi', shape: 'portrait' });
  it('has 12 interior pages between two covers, by default', () => {
    expect(pages.map(p => p.role)).toEqual(['cover-front', ...Array<string>(12).fill('interior'), 'cover-back']);
    expect(book.pages.map(p => p.id)).toEqual(pages.map(p => p.id));
  });
  it('names the pages', () => {
    expect(pages[0].name).toBe('Couverture');
    expect(pages[3].name).toBe('Page 3');
    expect(pages.at(-1)?.name).toBe('Quatrième de couverture');
  });
  it('has the Écran profile, French, and a slug', () => {
    expect(book).toMatchObject({ language: 'fr', slug: 'pipo-le-petit-nuage', publish: null });
    expect(book.format.marginProfile).toBe('screen');
    expect(book.sound.cues).toEqual([]);
  });
  it('is valid whole', () => {
    expect(BookSchema.safeParse(json(book)).success).toBe(true);
    expect(bookIssues(book)).toEqual([]);
    for (const page of pages) {
      expect(PageSchema.safeParse(json(page)).success).toBe(true);
      expect(pageIssues(page, book)).toEqual([]);
    }
    expect(
      reconcilePages(
        book,
        pages.map(p => p.id),
      ),
    ).toEqual({ missing: [], orphans: [] });
  });
  it('opens on the first interior page', () => expect(book.lastEditedPageId).toBe(pages[1].id));
  it('does not share its sound plan between books', () => {
    const other = createBook({ title: 'x', author: 'y', shape: 'square' });
    expect(other.book.sound).not.toBe(book.sound);
  });
  it('takes a profile, a language and a size', () => {
    const r = createBook({
      title: 'x',
      author: 'y',
      shape: 'landscape',
      marginProfile: 'print',
      language: 'en',
      interiorPages: 4,
    });
    expect(r.book).toMatchObject({
      language: 'en',
      format: { marginProfile: 'print', safeMm: { outer: 10, inner: 13 } },
    });
    expect(r.pages).toHaveLength(6);
  });
  it('draws each page at its size', () => {
    for (const p of pages)
      expect({ w: p.draw.canvas.width, h: p.draw.canvas.height }).toEqual(
        pageSurfacePx(book.format, book.cover, p.role),
      );
  });
});

describe('the fixtures', () => {
  it.each([
    ['square', squareBook],
    ['portrait', portraitBook],
    ['landscape', landscapeBook],
  ] as const)('the %s book is valid, and loads', (shape, make) => {
    const { book, pages } = make();
    expect(book.format.shape).toBe(shape);
    expect(pages).toHaveLength(6);
    const loaded = loadBook(json(book));
    expect(loaded).toEqual({ ok: true, value: book, repaired: false });
    for (const p of pages) expect(loadPage(json(p), book)).toEqual({ ok: true, value: p, repaired: false });
  });
  it('are the same on every call, with distinct ids', () => {
    expect(squareBook()).toEqual(squareBook());
    const ids = [squareBook(), portraitBook()].flatMap(({ book }) => [book.id, ...book.pages.map(p => p.id)]);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('have the sizes of their shape', () => {
    expect(squareBook().pages[0].draw.canvas).toMatchObject({ width: 2770, height: 2988 });
    expect(portraitBook().pages[1].draw.canvas).toMatchObject({ width: 2469, height: 3071 });
    expect(landscapeBook().pages[1].draw.canvas).toMatchObject({ width: 3071, height: 2469 });
    expect(fixtureBook('square').book.title).toBe('Pipo le petit nuage');
  });
});

describe('blankPage', () => {
  it('makes a page from its reference alone, whatever else the reference carries', () => {
    const { book } = squareBook();
    const ref = book.pages[1];
    if (!ref) throw new Error('no page');
    const page = blankPage(book.format, ref, '2026-12-14T10:00:00.000Z');
    expect(PageSchema.safeParse(page).success).toBe(true);
    expect(loadPage(json(page), book).ok).toBe(true);
    expect(page).toMatchObject({ id: ref.id, name: ref.name, role: ref.role });
  });
});

describe('the big book', () => {
  it('120 interior pages, each valid, each its own colour in turn, ids unique', () => {
    const { book, pages } = bigBook();
    expect(book.pages).toHaveLength(122);
    expect(bookIssues(book)).toEqual([]);
    expect(new Set(book.pages.map(p => p.id)).size).toBe(122);
    for (const p of pages) expect(loadPage(json(p), book).ok).toBe(true);
    expect(pages[1].draw.canvas.background).not.toBe(pages[2].draw.canvas.background);
  });
});
