// The printer's cover of a book not bound (spec F-193b, T-262): a sheet folded once in the middle and stapled with the
// interior's, printed on both sides. Its outer side is the open spread [quatrième | couverture], each cover's print
// picture — its finished page and its bleed on the top, bottom and outer edges, none at the fold (render/targets.ts
// `printBoxMm`) —; its inner side, as the sheet turned over shows it, [2ᵉ | 3ᵉ de couverture]: the front cover's inner
// face on the left, the back cover's on the right, each the finished page (cover/endpapers.ts). The sheet is the two
// finished pages and 3 mm of bleed on its four edges; no spine, no board, no thickness. Millimetres, from the sheet's
// top left corner.
import { coverSpineSide, type Rect, type Size } from '../formats.js';
import { printBoxMm } from '../render/targets.js';
import type { BookFormat } from '../schema/format.js';

export interface SoftCoverTemplate {
  /** The whole sheet: the open spread and its bleed on its four edges. */
  size: Size;
  /** The open spread: the two finished pages side by side. */
  trim: Rect;
  /** Where the sheet folds: the middle of the spread (x). */
  fold: number;
  /** The outer side: where each cover's print picture goes. */
  back: Rect;
  front: Rect;
  /** The inner side: where each cover's inner face goes, at its finished size. */
  frontInside: Rect;
  backInside: Rect;
}

export function softCoverTemplate(format: BookFormat): SoftCoverTemplate {
  const b = format.bleedMm;
  const { w, h } = format.trimMm;
  const back = printBoxMm(format, coverSpineSide('cover-back'));
  const front = printBoxMm(format, coverSpineSide('cover-front'));
  const fold = b + w;
  return {
    size: { w: 2 * (w + b), h: h + 2 * b },
    trim: { x: b, y: b, w: 2 * w, h },
    fold,
    back: { x: 0, y: 0, w: back.w, h: back.h },
    front: { x: fold, y: 0, w: front.w, h: front.h },
    frontInside: { x: b, y: b, w, h },
    backInside: { x: fold, y: b, w, h },
  };
}
