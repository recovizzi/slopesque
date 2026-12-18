// The marks of a printer's PDF (spec F-192, F-193, T-261, T-262): trim marks at the four corners of the finished page
// and fold marks over the cover's folds, drawn outside the bleed (never on what is printed), in the room the MediaBox
// keeps for them around the bleed. Millimetres, in the page's frame.
import type { Rect } from '../geometry.js';
import type { PdfLine } from './writer.js';

/** A mark starts this far from the bleed and is this long. */
export const MARK_GAP_MM = 1;
export const MARK_LENGTH_MM = 5;
/** The room a page keeps around its bleed for its marks. */
export const MARK_ROOM_MM = MARK_GAP_MM + MARK_LENGTH_MM;

/** Lines along `at` (x of a vertical cut, y of a horizontal one), beyond the bleed on both of its ends. */
function beyond(bleed: Rect, axis: 'x' | 'y', at: number): PdfLine[] {
  const g = MARK_GAP_MM,
    l = MARK_LENGTH_MM;
  if (axis === 'x') {
    const top = bleed.y - g,
      bottom = bleed.y + bleed.h + g;
    return [
      { x1: at, y1: top - l, x2: at, y2: top },
      { x1: at, y1: bottom, x2: at, y2: bottom + l },
    ];
  }
  const left = bleed.x - g,
    right = bleed.x + bleed.w + g;
  return [
    { x1: left - l, y1: at, x2: left, y2: at },
    { x1: right, y1: at, x2: right + l, y2: at },
  ];
}

/** The trim marks: the four edges of the finished page, prolonged beyond the bleed (eight lines). */
export const trimMarks = (trim: Rect, bleed: Rect): PdfLine[] => [
  ...beyond(bleed, 'x', trim.x),
  ...beyond(bleed, 'x', trim.x + trim.w),
  ...beyond(bleed, 'y', trim.y),
  ...beyond(bleed, 'y', trim.y + trim.h),
];

/** Fold marks above and below the bleed at each of these x (a cover's hinges and spine), and left and right of it at
 *  each of these y (a cover's boards' top and bottom). */
export const foldMarks = (xs: readonly number[], bleed: Rect, ys: readonly number[] = []): PdfLine[] => [
  ...xs.flatMap(x => beyond(bleed, 'x', x)),
  ...ys.flatMap(y => beyond(bleed, 'y', y)),
];
