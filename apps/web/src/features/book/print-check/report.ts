// The print report of the whole book (spec F-192, F-097, F-097d, F-097e, F-098): each page's print check,
// read before the printer's PDFs are made and in the Impression tab's « Tout le livre » — never a block. Its pages are
// read by the caller's reader (the session's pages in memory first: their marks « Contrôlé » as they are now). With the
// Écran margins, it can be read with the Impression ones instead, the book left as it is (a temporary look, as the
// margin profile's change offers). A page whose alerts are all checked is listed, not counted.
import {
  makeFormat,
  pageLabel,
  printCheck,
  type Book,
  type Page,
  type PageRef,
  type PrintAlert,
} from '@slopesque/book';
import { useEffect, useState } from 'react';

/** Which alerts the Impression tab lists: the page open's, or the whole book's. */
export type PrintFilter = 'page' | 'book';

/** A page with something to check. */
export interface ReportPage {
  pageId: string;
  /** « C1 », « 4 ». */
  label: string;
  /** « Page 4 », « Couverture ». */
  name: string;
  alerts: PrintAlert[];
}

/** A page of the book as the report reads it (null: it does not read back). */
export type ReadPage = (ref: PageRef) => Promise<Page | null>;

/** Reading a whole book's pages again waits this long after a change (a stroke, a mark). */
export const REPORT_DELAY = 200;

/** The pages with alerts, in the book's order (`printMargins`: checked with the Impression margins). */
export async function bookReport(read: ReadPage, book: Book, printMargins: boolean): Promise<ReportPage[]> {
  const checked = printMargins ? { ...book, format: makeFormat(book.format.shape, 'print') } : book;
  const out: ReportPage[] = [];
  for (const [index, ref] of book.pages.entries()) {
    const page = await read(ref);
    const alerts = page ? printCheck(page, checked) : [];
    if (alerts.length) out.push({ pageId: ref.id, label: pageLabel(book.pages, index), name: ref.name, alerts });
  }
  return out;
}

/** The pages with an alert still to check. */
export const pagesToCheck = (report: readonly ReportPage[]) =>
  report.filter(p => p.alerts.some(a => !a.checked)).length;

/** « 2 pages à vérifier ». */
export const toCheckWords = (pages: number) => `${pages} page${pages > 1 ? 's' : ''} à vérifier`;

/** The report of the open book, read again a moment after it changes (`read`: a new reader when its pages change);
 *  the last one kept meanwhile; null while the first is read. `on`: false while it is not shown (nothing read). */
export function useBookReport(read: ReadPage, book: Book, printMargins: boolean, on = true): ReportPage[] | null {
  const [report, setReport] = useState<{ printMargins: boolean; pages: ReportPage[] } | null>(null);
  useEffect(() => {
    if (!on) return;
    let live = true;
    const done = (pages: ReportPage[]) => live && setReport({ printMargins, pages });
    const t = setTimeout(() => void bookReport(read, book, printMargins).then(done, () => done([])), REPORT_DELAY);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [read, book, printMargins, on]);
  return report?.printMargins === printMargins ? report.pages : null;
}
