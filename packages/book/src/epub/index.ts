// A book's EPUB 3 in fixed layout (spec): the model of its pages (model.ts), its files and their paths
// (files.ts), the XHTML of a page and the navigation (xhtml.ts), the package document (opf.ts). The web renders the
// pictures and zips the files as they come (features/book/export/).
export {
  EPUB_SIDES,
  epubModel,
  epubTarget,
  type EpubImage,
  type EpubInput,
  type EpubModel,
  type EpubPage,
  type EpubSide,
  type EpubSound,
  type EpubSoundUse,
  type EpubSource,
} from './model.js';
export { EPUB_MIMETYPE, EPUB_PATHS } from './files.js';
export { epubPageXhtml } from './xhtml.js';
export { epubClosingFiles } from './opf.js';
