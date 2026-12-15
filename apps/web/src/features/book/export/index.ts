// The downloads of a book (spec « Tout se fabrique dans le panneau »), loaded on demand: made here from what
// `packages/book` writes and the pages the render pipeline gives, in parts, stopped when asked. This entry is the
// folder's only way in (scripts/book-boundaries.mjs).
//   epub.ts    the EPUB, zipped by fflate as its pages come
//   pdf.ts     a PDF, by the streaming writer of @slopesque/book/pdf (loaded at the first PDF)
//   parts.ts   a file made of Blob parts, never one array of the whole
//   words.ts   what the EPUB output says of the reading apps and of Kindle
export { EPUB_TYPE, EpubError, makeEpub, type EpubJob, type EpubPicture } from './epub';
export { makePdf, PDF_TYPE, type PdfJob } from './pdf';
export { BlobParts } from './parts';
export { EPUB_READERS, EPUB_WORDS } from './words';
