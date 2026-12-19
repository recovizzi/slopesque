// The book's print report (F-192, F-097d): the pages with alerts in order; a page that does not read back — null or a
// read that throws — is unread, never clean.
import { describe, expect, it } from 'vitest';
import { squareBook } from '../fixtures.js';
import { bookReport } from './report.js';

describe('the book’s print report', () => {
  it('a page read as null and a page whose read throws are both unread, in the book’s order', async () => {
    const { book, pages } = squareBook();
    const byId = new Map(pages.map(p => [p.id, p]));
    const read = async (ref: { id: string }) => {
      if (ref.id === book.pages[4].id) throw new Error('unreadable');
      return ref.id === book.pages[2].id ? null : (byId.get(ref.id) ?? null);
    };
    const report = await bookReport(read, book, false);
    expect(report.unread).toEqual([book.pages[2].id, book.pages[4].id]);
    expect(report.pages).toEqual([]);
  });

  it('every page read: nothing unread', async () => {
    const { book, pages } = squareBook();
    const byId = new Map(pages.map(p => [p.id, p]));
    const report = await bookReport(async ref => byId.get(ref.id) ?? null, book, true);
    expect(report.unread).toEqual([]);
  });
});
