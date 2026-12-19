// The book's structure (F-053, F-066, invariant 1): pages inserted, copied, removed, moved; the interior kept even by
// a blank page at its end; default names following their place; the covers never moving.
import { describe, expect, it } from 'vitest';
import { bookIssues } from './book-rules.js';
import { createBook } from './create.js';
import { duplicatePage, insertBlank, movePage, pageCan, promoteFiller, removePage } from './structure.js';
import { stapledBook } from './fixtures.js';
import { newUlid } from './ids.js';
import { ulid } from './test-support.js';

let n = 100;
const o = { now: new Date('2026-12-14T10:00:00Z'), newId: () => ulid(n++) };
const fresh = (interior = 4) =>
  createBook({ title: 'Pipo', author: 'Léa', shape: 'square', interiorPages: interior, ...o });
const roles = (b: { pages: { role: string }[] }) => b.pages.map(p => p.role[0]).join('');
const names = (b: { pages: { name: string }[] }) => b.pages.map(p => p.name);

describe('the structure of a book', () => {
  it('a page added makes the interior odd: a blank page at its end; another page takes it away', () => {
    const { book, pages } = fresh();
    const one = insertBlank(book, 2, o);
    expect(roles(one.book)).toBe('ciiiiifc');
    expect(one.added.map(p => p.role)).toEqual(['interior', 'filler']);
    expect(bookIssues(one.book)).toEqual([]);
    const two = insertBlank(one.book, 3, o);
    expect(roles(two.book)).toBe('ciiiiiic');
    expect(two.removed).toEqual([one.added[1].id]);
    expect(pages).toHaveLength(6);
  });

  it('a page removed: a blank page added, or the blank page taken away; a cover is never removed', () => {
    const { book } = fresh();
    const r = removePage(book, 2, o);
    expect(roles(r.book)).toBe('ciiifc');
    expect(r.removed).toEqual([book.pages[2].id]);
    expect(r.added.map(p => p.role)).toEqual(['filler']);
    const again = removePage(r.book, 1, o);
    expect(roles(again.book)).toBe('ciic');
    expect(again.removed).toHaveLength(2);
    expect(removePage(book, 0, o).book).toBe(book);
    expect(removePage(book, 5, o).book).toBe(book);
  });

  it('default names follow their place; a name given stays', () => {
    const { book } = fresh();
    const named = { ...book, pages: book.pages.map((p, i) => (i === 3 ? { ...p, name: 'La forêt' } : p)) };
    const r = insertBlank(named, 1, o);
    expect(names(r.book)).toEqual([
      'Couverture',
      'Page 1',
      'Page 2',
      'Page 3',
      'La forêt',
      'Page 5',
      'Page blanche',
      'Quatrième de couverture',
    ]);
  });

  it('a copy goes right after its page; a cover is not copied', () => {
    const { book, pages } = fresh();
    const r = duplicatePage(book, 2, pages[2], o);
    expect(r.book.pages[3].id).toBe(r.added[0].id);
    expect(r.added[0].draw).toEqual(pages[2].draw);
    expect(r.added[0].id).not.toBe(pages[2].id);
    expect(duplicatePage(book, 0, pages[0], o).added).toEqual([]);
  });

  it('moves between the covers, a blank page staying last', () => {
    const { book } = fresh();
    const ids = book.pages.map(p => p.id);
    const moved = movePage(book, 4, 2);
    expect(moved.pages.map(p => p.id)).toEqual([ids[0], ids[1], ids[4], ids[2], ids[3], ids[5]]);
    expect(movePage(book, 2, 0).pages[1].id).toBe(ids[2]);
    expect(movePage(book, 2, 99).pages[4].id).toBe(ids[2]);
    expect(movePage(book, 0, 2)).toBe(book);
    const withFiller = insertBlank(book, 1, o).book;
    const f = withFiller.pages.length - 2;
    expect(movePage(withFiller, 1, 99).pages[f].role).toBe('filler');
  });

  it('a blank page drawn on becomes a page like the others', () => {
    const r = insertBlank(fresh().book, 1, o);
    const id = r.added[1].id;
    const b = promoteFiller(r.book, id);
    expect(b.pages.find(p => p.id === id)).toMatchObject({ role: 'interior', name: 'Page 6' });
  });
});

describe('what may be done to a page', () => {
  const u = { now: o.now, newId: () => newUlid() };
  const hard = fresh().book;
  const withFiller = insertBlank(fresh().book, 2, o).book;
  const soft = stapledBook().book;

  it.each([
    ['a hard book', hard],
    ['a book with a blank page', withFiller],
    ['a soft book', soft],
  ])('%s: pageCan agrees with what the model does', (_name, book) => {
    const copy = fresh().pages[1];
    book.pages.forEach((ref, i) => {
      const can = pageCan(book, i);
      expect(duplicatePage(book, i, copy, u).book !== book, `duplicate ${i}`).toBe(can.duplicate);
      expect(removePage(book, i, u).book !== book, `remove ${i}`).toBe(can.remove);
      const to = i === 1 ? 2 : 1;
      expect(movePage(book, i, to) !== book, `move ${i}`).toBe(can.move);
      const before = insertBlank(book, i, u);
      const at = before.book.pages.findIndex(p => p.id === before.added[0].id);
      expect(at === i || (book.pages[i - 1]?.role === 'filler' && at === i - 1), `insert before ${i}`).toBe(
        can.insertBefore,
      );
      // next to a blank page, the new page takes its place (the blank page goes: the interior is even again)
      const after = insertBlank(book, i + 1, u);
      const landed = after.book.pages.findIndex(p => p.id === after.added[0].id);
      expect(landed === i + 1 || (ref.role === 'filler' && landed === i), `insert after ${i}`).toBe(can.insertAfter);
      expect(ref.role === 'filler' && can.move).toBe(false);
    });
  });

  it('nothing is possible for a page that is not there', () => {
    expect(pageCan(hard, 99)).toEqual({
      move: false,
      duplicate: false,
      remove: false,
      insertBefore: false,
      insertAfter: false,
    });
  });
});
