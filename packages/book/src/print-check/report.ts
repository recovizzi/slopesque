// The print report of a whole book (spec F-192, F-097, F-097d, F-097e, F-098): each page's print check, in the book's
// order, by the caller's reader. A page that does not read back — null, or a read that throws — is not clean: it is
// listed apart as unread, never counted among the pages without alerts.
import { makeFormat } from '../geometry.js';
import { pageLabel } from '../spreads.js';
import type { Book } from '../schema/book.js';
import type { Page, PageRef } from '../schema/page.js';
import { printCheck, type PrintAlert } from './check.js';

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

export interface BookReport {
  /** The pages with alerts, in the book's order. */
  pages: ReportPage[];
  /** The ids of the pages that did not read back, in the book's order. */
  unread: string[];
}

/** The pages with alerts and those that could not be read (`printMargins`: checked with the Impression margins). */
export async function bookReport(read: ReadPage, book: Book, printMargins: boolean): Promise<BookReport> {
  const checked = printMargins ? { ...book, format: makeFormat(book.format.shape, 'print') } : book;
  const out: BookReport = { pages: [], unread: [] };
  for (const [index, ref] of book.pages.entries()) {
    const page = await read(ref).catch(() => null);
    if (!page) {
      out.unread.push(ref.id);
      continue;
    }
    const alerts = printCheck(page, checked);
    if (alerts.length) out.pages.push({ pageId: ref.id, label: pageLabel(book.pages, index), name: ref.name, alerts });
  }
  return out;
}

/** The pages with an alert still to check. */
export const pagesToCheck = (report: readonly ReportPage[]) =>
  report.filter(p => p.alerts.some(a => !a.checked)).length;
