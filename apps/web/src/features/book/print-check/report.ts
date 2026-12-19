// The print report of the whole book (spec F-192, F-097, F-097d, F-097e, F-098): each page's print check,
// read before the printer's PDFs are made and in the Impression tab's « Tout le livre » — never a block. Its pages are
// read by the caller's reader (the session's pages in memory first: their marks « Contrôlé » as they are now). With the
// Écran margins, it can be read with the Impression ones instead, the book left as it is (a temporary look, as the
// margin profile's change offers). A page whose alerts are all checked is listed, not counted; a page that did not
// read is said, never taken for clean (the model's `bookReport`).
import { bookReport, type Book, type BookReport, type ReadPage } from '@slopesque/book';
import { useEffect, useState } from 'react';

/** Which alerts the Impression tab lists: the page open's, or the whole book's. */
export type PrintFilter = 'page' | 'book';

/** Reading a whole book's pages again waits this long after a change (a stroke, a mark). */
export const REPORT_DELAY = 200;

/** « 2 pages à vérifier ». */
export const toCheckWords = (pages: number) => `${pages} page${pages > 1 ? 's' : ''} à vérifier`;

/** « 1 page n’a pas pu être contrôlée. » / « 3 pages n’ont pas pu être contrôlées. » */
export const uncheckedWords = (pages: number) =>
  pages > 1 ? `${pages} pages n’ont pas pu être contrôlées.` : '1 page n’a pas pu être contrôlée.';

/** The report of the open book, read again a moment after it changes (`read`: a new reader when its pages change);
 *  the last one kept meanwhile; null while the first is read. `on`: false while it is not shown (nothing read). */
export function useBookReport(read: ReadPage, book: Book, printMargins: boolean, on = true): BookReport | null {
  const [report, setReport] = useState<{ printMargins: boolean; report: BookReport } | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const done = (next: BookReport) => live && setReport({ printMargins, report: next });
    const unreadAll = () => done({ pages: [], unread: book.pages.map(p => p.id) });
    const t = setTimeout(() => void bookReport(read, book, printMargins).then(done, unreadAll), REPORT_DELAY);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [read, book, printMargins, on]);
  return report?.printMargins === printMargins ? report.report : null;
}
