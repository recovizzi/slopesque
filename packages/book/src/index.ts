// @slopesque/book — the pure model of « Ma Petite Histoire »: no DOM, no React, no three, no I/O. A book is a skeleton
// (`book.json`) and pages (`pages/<id>.json`), each page a drawing of `@slopesque/draw` in pixels at 300 dpi.
//   units.ts, ids.ts         millimetres and pixels; ULIDs
//   schema/                  the zod schemas (types inferred): format, page, book, sound, presentation, preset, meta,
//                            manifest; `draw-seam.ts` is the one file that reads the drawing's document
//   book-rules.ts, page-rules.ts, sound-rules.ts, load.ts   the invariants of spec § 5.4, their repair, loading
//   formats.ts               the formats, the margin profiles, the geometry of a page and of a cover, the spine
//   create.ts, fixtures.ts   a new book; the small books the tests share (`@slopesque/book/fixtures`)
//   name-fold.ts, slug.ts, publish-name.ts   file slugs and the name of the published address
//   manifest-rules.ts        a manifest's files and coherence (checked by the server before it publishes)
//   page/                    the page of a book (`bookPage`: a single file, an archive, the server) and its build hash
export { PX_PER_MM, mm, px } from './units.js';
export { newUlid, UlidSchema, ulidTime, type Ulid } from './ids.js';
export * from './schema/common.js';
export * from './schema/format.js';
export * from './schema/page.js';
export * from './schema/sound.js';
export * from './schema/presentation.js';
export * from './schema/preset.js';
export * from './schema/book.js';
export * from './schema/meta.js';
export * from './schema/manifest.js';
export * from './formats.js';
export { bookIssues, interiorOf, repairBook } from './book-rules.js';
export { MAX_PAGE_LAYERS, pageIssues, repairPage } from './page-rules.js';
export { cueOf, cuesUsing, dropPageCue, dropSound, repairSound, soundIssues } from './sound-rules.js';
export { loadBook, loadPage, reconcilePages, type Loaded } from './load.js';
export {
  createBook,
  DEFAULT_INTERIOR_PAGES,
  EMPTY_HASH,
  MIN_INTERIOR_PAGES,
  type BookWithPages,
  type NewBook,
} from './create.js';
export { foldName } from './name-fold.js';
export { FALLBACK_SLUG, SLUG_MAX, SlugSchema, slugFromTitle } from './slug.js';
export {
  checkPublishName,
  PUBLISH_NAME_MAX,
  PUBLISH_NAME_MIN,
  PublishNameSchema,
  RESERVED_BOOK_NAMES,
  type PublishNameCheck,
  type PublishNameReason,
} from './publish-name.js';
export { PAGE_FORMAT, type DrawDocument, type Layer } from './draw-seam.js';
export {
  manifestFiles,
  manifestIssues,
  mapManifestFiles,
  type ManifestFile,
  type ManifestFileKind,
} from './manifest-rules.js';
export { BOOK_PAGE_IDS, bookPage, type BookPageInput, type BookPageLinks } from './page/book-page.js';
export { bookBuildHash, canonicalJson, sha256Hex } from './page/build-hash.js';
export { escapeHtml } from './page/escape.js';
