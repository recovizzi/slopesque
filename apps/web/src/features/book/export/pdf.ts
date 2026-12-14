// A PDF of the book (spec « Écrivain PDF en flux », D-14, T-264): the writer of `@slopesque/book/pdf`, loaded at the
// first PDF, given the pages one at a time — the caller renders a page and encodes it in JPEG, the writer passes it
// on to the file's parts, and the page is let go before the next is asked for. Progress after each page; stopped by
// the signal, nothing kept.
import type { PdfInfo, PdfPage } from '@slopesque/book/pdf';
import { BlobParts } from './parts';

export const PDF_TYPE = 'application/pdf';

export interface PdfJob {
  info: PdfInfo;
  /** How many PDF pages. */
  count: number;
  /** The PDF page `index` (from 0), its JPEGs encoded. */
  page(index: number): Promise<PdfPage>;
  progress?(done: number, total: number): void;
  signal?: AbortSignal;
}

/** The PDF's file. Rejects with the signal's reason when stopped. */
export async function makePdf(job: PdfJob): Promise<Blob> {
  job.signal?.throwIfAborted();
  const { pdfWriter } = await import('@slopesque/book/pdf');
  const parts = new BlobParts();
  const writer = pdfWriter(chunk => parts.push(chunk), job.info);
  for (let i = 0; i < job.count; i++) {
    const page = await job.page(i);
    job.signal?.throwIfAborted();
    writer.addPage(page);
    job.progress?.(i + 1, job.count);
  }
  writer.end();
  return parts.blob(PDF_TYPE);
}
