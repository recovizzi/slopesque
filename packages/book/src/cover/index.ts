// The covers' parts the model makes (spec F-062…F-064, F-069b): the spine (spine.ts), the endpapers (endpapers.ts),
// their colours (colour.ts) and their small drawings (documents.ts); the printer's cover in one piece (print-cover.ts).
export { lighten } from './colour.js';
export { endpaperDocument, SPINE_TEXT_ID, spineDocument, spineSizePx } from './documents.js';
export { endpaperLook, endpaperSizeMm, type EndpaperLook } from './endpapers.js';
export { interiorCount, sheetsOf, spineAlert, spineLayout, type SpineLayout } from './spine.js';
export {
  coverSpineMm,
  coverTemplate,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAGE_RANGE_MM,
  PRINT_PAPER_RANGE_MM,
  type CoverPart,
  type CoverPrintOptions,
  type CoverTemplate,
} from './print-cover.js';
