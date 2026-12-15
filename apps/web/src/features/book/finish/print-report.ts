// The print report of the whole book (spec F-192, F-097, F-098; TS-IMP-07): each page's print check, read before the
// printer's PDFs are made — never a block. With the Écran margins, it can be read with the Impression ones instead, the
// book left as it is (a temporary look, as the margin profile's change offers).
import { makeFormat, pageLabel, printCheck, type Book, type PrintAlert } from '@slopesque/book';
import { useEffect, useState } from 'react';
import type { BookRenders } from '../render';

/** A page with something to check. */
export interface ReportPage {
  pageId: string;
  /** « C1 », « 4 ». */
  label: string;
  alerts: PrintAlert[];
}

/** The pages with alerts, in the book's order (`printMargins`: checked with the Impression margins). */
export async function bookReport(
  renders: Pick<BookRenders, 'page'>,
  book: Book,
  printMargins: boolean,
): Promise<ReportPage[]> {
  const checked = printMargins ? { ...book, format: makeFormat(book.format.shape, 'print') } : book;
  const out: ReportPage[] = [];
  for (const [index, ref] of book.pages.entries()) {
    const page = await renders.page(ref.id);
    const alerts = page ? printCheck(page, checked) : [];
    if (alerts.length) out.push({ pageId: ref.id, label: pageLabel(book.pages, index), alerts });
  }
  return out;
}

/** « 2 pages à vérifier ». */
export const toCheckWords = (pages: number) => `${pages} page${pages > 1 ? 's' : ''} à vérifier`;

/** The report of the open book, read again when it changes (null while it is read). */
export function useBookReport(renders: BookRenders, book: Book, printMargins: boolean): ReportPage[] | null {
  const [report, setReport] = useState<{ of: Book; printMargins: boolean; pages: ReportPage[] } | null>(null);
  useEffect(() => {
    let live = true;
    const done = (pages: ReportPage[]) => live && setReport({ of: book, printMargins, pages });
    void bookReport(renders, book, printMargins).then(done, () => done([]));
    return () => {
      live = false;
    };
  }, [renders, book, printMargins]);
  return report?.of === book && report.printMargins === printMargins ? report.pages : null;
}
