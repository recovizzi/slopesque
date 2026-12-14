// A book's EPUB 3 in fixed layout (spec § 9.8): the model of its pages (model.ts), its files and their paths
// (files.ts), the XHTML of a page and the navigation (xhtml.ts), the package document (opf.ts). The web renders the
// pictures and zips the files as they come (features/book/export/).
export {
  EPUB_SIDES,
  epubModel,
  epubPictureSize,
  soundButton,
  type EpubImage,
  type EpubInput,
  type EpubModel,
  type EpubPage,
  type EpubSide,
  type EpubSound,
  type EpubSoundUse,
} from './model.js';
export { EPUB_CONTAINER, EPUB_MIMETYPE, EPUB_PATHS, EPUB_SCRIPT, EPUB_STYLE } from './files.js';
export { epubNavXhtml, epubPageXhtml, xmlText } from './xhtml.js';
export { epubClosingFiles, epubPackageOpf } from './opf.js';
