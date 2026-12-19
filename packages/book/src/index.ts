// @slopesque/book — the pure model of « Ma Petite Histoire »: no DOM, no React, no three, no I/O. A book is a skeleton
// (`book.json`) and pages (`pages/<id>.json`), each page a drawing of `@slopesque/draw` in pixels at 300 dpi.
//   units.ts, ids.ts         millimetres, points and pixels; ULIDs
//   schema/                  the zod schemas (types inferred): format, page, book, sound, presentation, preset,
//                            manifest, version; `draw-seam.ts` is the one file that reads the drawing's document
//   book-rules.ts, load.ts   the book's invariants and their repair; loading a book and its pages
//   geometry.ts              the formats, the margin profiles, the geometry of a page and of a cover, the spine
//                            (`@slopesque/book/geometry`, without zod: the reader's bundle)
//   reader-rules.ts          the hard cover, the preset a book is shown with, the small texture's side
//                            (`@slopesque/book/reader-rules`, without zod: the reader's bundle)
//   page/                    a page of the book: the editor's profile, its invariants, the « Page texte » zone
//   sound/                   the ambience timeline, the sounds of a place, the effects' queue, the manifest's sound
//                            (`@slopesque/book/sound`, without zod: the reader's bundle); the sound plan's invariants,
//                            the studio's changes to it and what its frieze and Page tab show (not in that entry)
//   marks.ts                 the marks of a page in the editor
//   structure.ts, background.ts pages inserted, copied, removed, moved; a background copied
//   spreads.ts               the spreads of the page list
//   create.ts, fixtures.ts   a new book; the small books the tests share (`@slopesque/book/fixtures`)
//   reshape.ts               « Dupliquer vers un autre format »: a book and its pages made again at another shape
//   binding.ts               the three bindings: the covers laid again, a stapled book's pages four to a signature
//   rich-key.ts              the key of a rich layer's picture (invariant 9)
//   name-fold.ts, slug.ts, publish-name.ts   file slugs and the name of the published address
//   project.ts               a book's publication state, the reminders, a book's copy
//   mph.ts                   the files of a book's project (`.mph` and the device's folder), read into a new book
//   manifest-rules.ts        a manifest's files and coherence (checked by the server before it publishes)
//   html/                    the HTML page of a book (`bookPage`: a single file, an archive, the server), its build
//                            hash and its contract with the reader (`@slopesque/book/page-ids`); what its pages share
//                            with the books host (`site.ts`: the tool's name, the colour behind the book, the icon)
//   print-check/             the print check of a page: its zones, its alerts and their fixes; the book's binding lines
//   cover/                   the spine and the endpapers: their text, colours and small drawings; the printer's cover
//   render/                  what a book is rendered to: each target's box and encoding, the paper under a render, the
//                            render cache's fingerprints, the pages' words
//   epub/                    the book as an EPUB 3 in fixed layout: its pages, its XHTML and package document
//   pdf/                     the streaming PDF writer (`@slopesque/book/pdf`, its own entry: loaded on demand)
//
// The bindings' vocabulary, one name for each thing in every stored form (`book.json`, `.mph`, manifest, preset), in
// the server's validation, the reader, the app, the tests and the spec; the interface's words are the French ones:
//   « Relié »               `hardcover`     boards, overhang, a spine; `hasSpine`; the preset's `book` and
//                                           `materials.cover`
//   « Non relié (agrafé) »  `stapled`       saddle stitched; `isSoft` and `isStapled`; the preset's `softCover` and
//                                           `staples`
//   « Dos carré collé »     `perfectBound`  glued on a square spine; `isSoft` and `hasSpine`; the preset's `softCover`
//                                           and `perfectBound` (its block), the `PERFECT_*` figures
//   « souple »              soft            both bindings without boards (`isSoft`), a family and not a kind: their
//                                           covers are pages, their endpaper (« garde ») behind them; `softCover`
//   sheet                   a leaf, two pages (`sheetCount`, the manifest's `sheets`, a hard spine's width)
//   signature               a sheet folded into four pages, a stapled book's unit (`SIGNATURE_PAGES`)
// A kind is the book's adjective in camelCase English (a hardcover, stapled, perfect-bound book).
export { PX_PER_MM, PX_PER_PT, mm, px } from './units.js';
export { newUlid, UlidSchema, type Ulid } from './ids.js';
export * from './schema/common.js';
export * from './schema/format.js';
export * from './schema/page.js';
export * from './schema/sound.js';
export * from './schema/presentation.js';
export * from './schema/preset.js';
export * from './schema/book.js';
export * from './schema/manifest.js';
export * from './schema/version.js';
export * from './geometry.js';
export { pageLabel, spreadOf, spreadPages, spreadsOf, type Spread } from './spreads.js';
export { BOOK_PAGE_PROFILE, PAGE_SIDE } from './page/profile.js';
export { pageMarks, trimBoxPx, type MarkLine, type MarkZone, type PageMarkSet } from './marks.js';
export {
  duplicatePage,
  insertBlank,
  movePage,
  pageCan,
  promoteFiller,
  refOf,
  removePage,
  type PageAbilities,
  type StructureChange,
  type StructureOptions,
} from './structure.js';
export { BACKGROUND_SWATCHES, backgroundOf, copyBackground, TEXT_SWATCHES } from './background.js';
export {
  adjustMainText,
  isTextPage,
  makeTextPage,
  mainZonePx,
  withMainText,
  type TextPageRefusal,
} from './page/text.js';
export { MAX_PAGE_LAYERS, repairPage } from './page/rules.js';
export { cueOf, cuesUsing, dropPageCue, dropSound, repairSound } from './sound/rules.js';
export * from './sound/index.js';
export {
  addSound,
  changeSound,
  clearMark,
  markOf,
  moveMark,
  choosePageTurn,
  PAGE_TURN_NONE,
  PAGE_TURN_RUSTLE,
  pageTurnOf,
  putMark,
  SILENCE,
  soundsBytes,
  SOUNDS_HEAVY_BYTES,
  type SoundChange,
  type PageTurnChoice,
  type SoundMark,
  type SoundTrack,
} from './sound/edit.js';
export { friezeOf, hearingAt, type FriezePage, type FriezeSpread, type PageHearing } from './sound/frieze.js';
export { loadBook, loadPage, reconcilePages, type Loaded } from './load.js';
export {
  blankPage,
  createBook,
  DEFAULT_INTERIOR_PAGES,
  EMPTY_HASH,
  MIN_INTERIOR_PAGES,
  type BookWithPages,
  type NewBook,
} from './create.js';
export { reshapeTo, type BookReshape } from './reshape.js';
export * from './binding.js';
export { retitle, slugFromTitle } from './slug.js';
export { checkPublishName, type PublishNameCheck, type PublishNameReason } from './publish-name.js';
export {
  asRichDoc,
  drawingText,
  richTextOf,
  type DrawAsset,
  type DrawDocument,
  type Layer,
  type RichLayer,
} from './draw-seam.js';
export { bookTextLook, richKeyContext, richPictureKey, type BookTextLook, type RichKeyContext } from './rich-key.js';
export {
  backupDue,
  backupReminderIn,
  copyOfBook,
  copyTitle,
  DAY_MS,
  daysSince,
  daysUntil,
  EXPIRY_WARNING_DAYS,
  expiringSoon,
  needsCare,
  PUBLISH_STATES,
  publishStateOf,
  remindedBook,
  type CareFields,
  type PublishState,
} from './project.js';
export {
  ASSETS_DIR,
  assetName,
  assetPath,
  BOOK_FILE,
  bookAssets,
  MPH_INFO,
  MPH_VERSION,
  pageAssets,
  pageName,
  pagePath,
  PAGES_DIR,
  readMph,
  referencedAssets,
  thumbName,
  thumbPath,
  THUMBS_DIR,
  typeOf,
  type MphFiles,
  type MphInfo,
  type MphRead,
  type MphRefusal,
} from './mph.js';
export {
  HOME_BOOK_MAX_BYTES,
  manifestFiles,
  manifestIssues,
  mapManifestFiles,
  type ManifestFile,
  type ManifestFileKind,
} from './manifest-rules.js';
export {
  BOOK_PAGE_IDS,
  bookPage,
  defaultDescription,
  interiorPageCount,
  type BookPageIcon,
  type BookPageInput,
  type BookPageLinks,
} from './html/book-page.js';
export { BOOK_ICON_SVG, BOOK_SITE_NAME, NIGHT_BLUE, stageColour } from './html/site.js';
export { bookBuildHash } from './html/build-hash.js';
export * from './print-check/index.js';
export * from './cover/index.js';
export * from './render/index.js';
export * from './epub/index.js';
export { jpegInfo, type JpegInfo } from './pdf/jpeg.js';
