// @slopesque/book/pdf — the streaming PDF writer (spec D-14), its own entry: the web imports it on demand, at the
// first PDF (features/book/export/). Pure: no DOM, no zod; bytes in, bytes out.
//   writer.ts   the pages (their boxes, their JPEGs, their marks) written as they come to a sink
//   jpeg.ts     a JPEG's size and channels, read from its frame header
//   icc.ts      the sRGB profile of the output intent, written from the standard's numbers
//   marks.ts    trim and fold marks outside the bleed
//   layout.ts   the pages of the screen PDF, the printer's PDF and the printer's cover, planned before rendering
export {
  PdfError,
  pdfNumber,
  pdfText,
  pdfWriter,
  type PdfFill,
  type PdfImage,
  type PdfInfo,
  type PdfLine,
  type PdfPage,
  type PdfSink,
  type PdfWriter,
} from './writer.js';
export { PT_PER_MM } from '../units.js';
export { jpegInfo, type JpegInfo } from './jpeg.js';
export { srgbProfile, SRGB_PROFILE_NAME } from './icc.js';
export { foldMarks, MARK_GAP_MM, MARK_LENGTH_MM, MARK_ROOM_MM, trimMarks } from './marks.js';
export {
  coverPlan,
  printPage,
  printPlan,
  screenPlan,
  type CoverPlanOptions,
  type PdfSource,
  type PlannedPage,
} from './layout.js';
