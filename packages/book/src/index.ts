// @slopesque/book — the pure model of « Ma Petite Histoire »: no DOM, no React, no three, no I/O. A book is a skeleton
// (`book.json`) and pages (`pages/<id>.json`), each page a drawing of `@slopesque/draw` in pixels at 300 dpi.
//   units.ts, ids.ts         millimetres, points and pixels; ULIDs
//   schema/                  the zod schemas (types inferred): format, page, book, sound, presentation, preset, meta,
//                            manifest, version; `draw-seam.ts` is the one file that reads the drawing's document
//   book-rules.ts, load.ts   the book's invariants (spec § 5.4) and their repair; loading a book and its pages
//   geometry.ts              the formats, the margin profiles, the geometry of a page and of a cover, the spine
//                            (`@slopesque/book/geometry`, without zod: the reader's bundle)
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
//   project.ts               the index's summary of a book, its publication state, the reminders, a book's copy
//   mph.ts                   the files of a book's project (`.mph` and the device's folder), read into a new book
//   manifest-rules.ts        a manifest's files and coherence (checked by the server before it publishes)
//   html/                    the HTML page of a book (`bookPage`: a single file, an archive, the server), its build
//                            hash and its contract with the reader (`@slopesque/book/page-ids`)
//   print-check/             the print check of a page: its zones, its alerts and their fixes; the book's binding lines
//   cover/                   the spine and the endpapers: their text, colours and small drawings; the printer's cover
//   render/                  what a book is rendered to: each target's box and encoding, the paper under a render, the
//                            render cache's fingerprints, the pages' words
//   epub/                    the book as an EPUB 3 in fixed layout: its pages, its XHTML and package document
//   pdf/                     the streaming PDF writer (`@slopesque/book/pdf`, its own entry: loaded on demand)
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
export * from './schema/version.js';
export * from './geometry.js';
export { pageLabel, spreadOf, spreadPages, spreadsOf, type Spread } from './spreads.js';
export { BOOK_PAGE_PROFILE, PAGE_SIDE } from './page/profile.js';
export { pageMarks, trimBoxPx, type MarkLine, type MarkZone, type PageMarkSet } from './marks.js';
export {
  duplicatePage,
  insertBlank,
  insertPage,
  movePage,
  promoteFiller,
  refOf,
  removePage,
  type StructureChange,
  type StructureOptions,
} from './structure.js';
export { BACKGROUND_SWATCHES, backgroundOf, copyBackground, TEXT_SWATCHES } from './background.js';
export {
  adjustMainText,
  isTextPage,
  mainZoneMm,
  makeTextPage,
  mainZonePx,
  placeMainText,
  withMainText,
  ZONE_EXTRA_MM,
  ZONE_MARGINS,
  zoneMarginOf,
  type TextPageRefusal,
  type ZoneMargin,
} from './page/text.js';
export { bookIssues, interiorOf, repairBook } from './book-rules.js';
export { MAX_PAGE_LAYERS, pageIssues, repairPage } from './page/rules.js';
export { cueOf, cuesUsing, dropPageCue, dropSound, repairSound, soundIssues } from './sound/rules.js';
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
  trackOf,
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
export { reshapeBook, reshapePage, reshapeTo, type BookReshape } from './reshape.js';
export * from './binding.js';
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
export {
  asRichDoc,
  drawingText,
  PAGE_FORMAT,
  richLayers,
  richTextOf,
  type DrawAsset,
  type DrawDocument,
  type Layer,
  type RichLayer,
} from './draw-seam.js';
export {
  bookTextLook,
  DEFAULT_LEADING,
  RICH_RASTER_VERSION,
  richKeyContext,
  richPictureKey,
  stalePictures,
  type BookTextLook,
  type RichKeyContext,
} from './rich-key.js';
export {
  BACKUP_REMINDER_DAYS,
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
  projectMeta,
  publishStateOf,
  type CareFields,
} from './project.js';
export {
  ASSETS_DIR,
  assetName,
  assetPath,
  BOOK_FILE,
  bookAssets,
  extensionOf,
  MPH_INFO,
  MPH_VERSION,
  MphInfoSchema,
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
  type BookPageInput,
  type BookPageLinks,
} from './html/book-page.js';
export { bookBuildHash, canonicalJson, sha256Hex } from './html/build-hash.js';
export { escapeHtml } from './html/escape.js';
// the print check (print-check/)
export {
  applyPrintFix,
  GOOD_DPI,
  IMPORTANT_KINDS,
  isImportant,
  MIN_STROKE_PT,
  POOR_DPI,
  PRINT_DPI,
  PRINT_FIX_LABELS,
  PRINT_RULES,
  printAlertCounts,
  printCheck,
  printZones,
  PX_PER_PT,
  type PrintAlert,
  type PrintFix,
  type PrintLevel,
  type PrintRule,
  type PrintZones,
  type Side,
} from './print-check/index.js';
export { bookAlerts, fillLabel, rebindLabel, type BookAlert } from './print-check/index.js';
export { keptKeys, MAX_CHECKED, toggleKey } from './print-check/index.js';
// the spine and the endpapers (cover/)
export {
  DARK_INK,
  ENDPAPER_LIGHTEN,
  ENDPAPER_PICTURE_ID,
  ENDPAPER_REVEAL_MM,
  endpaperDocument,
  endpaperLook,
  endpaperSizeMm,
  inkOn,
  endpaperSizePx,
  interiorCount,
  sheetsOf,
  LIGHT_INK,
  lighten,
  luminance,
  MIN_SPINE_MM,
  PAPER,
  solidOf,
  SPINE_END_MM,
  SPINE_MAX_PT,
  SPINE_MIN_PT,
  SPINE_TEXT_ID,
  spineAlert,
  spineDocument,
  spineLayout,
  spineSizeMm,
  spineSizePx,
  spineTextPages,
  type EndpaperLook,
  type SpineLayout,
  coverSpineMm,
  coverTemplate,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAPER_RANGE_MM,
  type CoverPart,
  type CoverPrintOptions,
  type CoverTemplate,
} from './cover/index.js';
export {
  endpaperRenderSpec,
  EPUB_LARGE_SIDE,
  EPUB_SIDE,
  HD_SIDE,
  JPEG_QUALITY,
  LOW_SIDE,
  pageRenderSpec,
  PDF_SCREEN_DPI,
  placeOf,
  printBoxMm,
  PRINT_QUALITY,
  RENDER_TARGETS,
  SCREEN_SIDE,
  THUMB_SIDE,
  WEBP_QUALITY,
  wholeRenderSpec,
  type PagePlace,
  type RenderSpec,
  type RenderTarget,
  type RenderType,
} from './render/targets.js';
export { onPaper } from './render/paper.js';
export {
  BASE64_GROWTH,
  BYTES_PER_PIXEL,
  HEAVY_FILE_BYTES,
  outputWeights,
  pictureSize,
  soundsWeight,
  texturesWeight,
  type OutputWeights,
} from './render/estimate.js';
export { drawingHash, RENDER_VERSION, renderKey } from './render/render-key.js';
export { pagesText, type PageText } from './render/text.js';
export * from './epub/index.js';
export { jpegInfo, type JpegInfo } from './pdf/jpeg.js';
