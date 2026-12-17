// The covers' parts the model makes (spec F-062…F-064, F-069b): the spine (spine.ts), the endpapers (endpapers.ts),
// their colours (colour.ts) and their small drawings (documents.ts); the printer's cover in one piece (print-cover.ts).
export { DARK_INK, inkOn, LIGHT_INK, lighten, luminance, PAPER, solidOf } from './colour.js';
export {
  ENDPAPER_PICTURE_ID,
  endpaperDocument,
  endpaperSizePx,
  SPINE_TEXT_ID,
  spineDocument,
  spineSizePx,
} from './documents.js';
export { ENDPAPER_LIGHTEN, ENDPAPER_REVEAL_MM, endpaperLook, endpaperSizeMm, type EndpaperLook } from './endpapers.js';
export {
  interiorCount,
  sheetsOf,
  MIN_SPINE_MM,
  SPINE_END_MM,
  SPINE_MAX_PT,
  SPINE_MIN_PT,
  spineAlert,
  spineLayout,
  spineSizeMm,
  spineTextPages,
  type SpineLayout,
} from './spine.js';
export {
  coverSpineMm,
  coverTemplate,
  PRINT_BOARD_RANGE_MM,
  PRINT_PAPER_MM,
  PRINT_PAPER_RANGE_MM,
  type CoverPart,
  type CoverPrintOptions,
  type CoverTemplate,
} from './print-cover.js';
