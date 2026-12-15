// The downloads of a book and the files of its publication (spec « Tout se fabrique dans le panneau »), loaded on
// demand: made here from what `packages/book` writes and the pages the render pipeline gives, in parts, stopped when
// asked. This entry is the folder's only way in (scripts/book-boundaries.mjs).
//   build.ts          a book's files — textures, sounds, the manifest naming them by their SHA-256, its build hash —:
//                     what the single file, the site archive and the publication carry
//   outputs.ts        the downloads as « Terminer » asks for them: the single file or the site archive, the EPUB
//   html.ts           the single file (`data:` addresses) and the site archive (relative paths), by `bookPage`
//   reader-files.ts   the reader's script and style sheet as text, and its fingerprint
//   epub.ts           the EPUB, zipped by fflate as its pages come
//   pdf.ts            a PDF, by the streaming writer of @slopesque/book/pdf (loaded at the first PDF)
//   pdf-outputs.ts    the screen PDF, the printer's interior pages, the printer's cover
//   parts.ts          a file made of Blob parts, never one array of the whole
//   words.ts          what the EPUB output says of the reading apps and of Kindle
export { buildBook, BuildError, type BookFile, type BuildJob, type BuiltBook } from './build';
export { bookFiles, makeEpubFile, makeHtml, type MadeFile, type OutputContext } from './outputs';
export { base64, dataUri, HTML_TYPE, singleHtml, siteArchive, sitePath, ZIP_TYPE } from './html';
export { READER_BYTES, readerFiles, type ReaderFiles } from './reader-files';
export { EPUB_TYPE, EpubError, makeEpub, type EpubJob, type EpubPicture } from './epub';
export { makePdf, PDF_TYPE, type PdfJob } from './pdf';
export { makeCoverPdf, makePrintPdf, makeScreenPdf, type CoverPdfOptions } from './pdf-outputs';
export { BlobParts } from './parts';
export { EPUB_READERS, EPUB_WORDS } from './words';
