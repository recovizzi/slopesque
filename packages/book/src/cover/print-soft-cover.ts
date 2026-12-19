// The printer's cover of a soft book (spec F-193b, T-262), one sheet printed on both sides. Stapled: folded once in
// the middle and stapled with the interior's sheets. Perfect bound (« Dos carré collé »): folded twice, around the
// spine, glued on the block's back. Its outer side is the open spread [quatrième | dos | couverture] — each cover's
// print picture, its finished page and its bleed on the top, bottom and outer edges, none at the spine
// (render/targets.ts `printBoxMm`), the spine's band between them (none when stapled) —; its inner side, as the sheet
// turned over shows it, [2ᵉ | 3ᵉ de couverture]: the endpaper edge to edge, the front cover's inside on the left, the
// back cover's on the right, each the endpaper's whole drawing (its finished page and its bleed, cover/endpapers.ts)
// cut at the fold — or, perfect bound, short of the glue's band, left blank around the spine. The sheet is the open
// spread and 3 mm of bleed on its four edges; no board, no turn-in. Millimetres, from the sheet's top left corner.
import { coverSpineSide, PERFECT_GLUE_MM, type Rect, type Size } from '../geometry.js';
import { printBoxMm } from '../render/targets.js';
import type { BookFormat } from '../schema/format.js';

/** A picture placed at `box`, only what falls in `clip` printed. */
export interface ClippedBox {
  box: Rect;
  clip: Rect;
}

export interface SoftCoverTemplate {
  /** The whole sheet: the open spread and its bleed on its four edges. */
  size: Size;
  /** The open spread: the two finished pages and the spine between them. */
  trim: Rect;
  /** Where the sheet folds (x): the middle (stapled), the spine's two edges (perfect bound). */
  folds: number[];
  /** The outer side: where each cover's print picture goes. */
  back: Rect;
  front: Rect;
  /** The spine's band from the top of the sheet to its bottom, and its finished part (null: stapled). */
  spine: Rect | null;
  spineFace: Rect | null;
  /** The inner side: the endpaper's drawing behind each cover, cut at the fold or short of the glue. */
  frontInside: ClippedBox;
  backInside: ClippedBox;
}

/** The sheet of a soft cover around a spine of `spineMm` (0: stapled, no spine). */
export function softCoverTemplate(format: BookFormat, spineMm = 0): SoftCoverTemplate {
  const b = format.bleedMm;
  const { w, h } = format.trimMm;
  const s = Math.max(0, spineMm);
  const glue = s > 0 ? PERFECT_GLUE_MM : 0;
  const back = printBoxMm(format, coverSpineSide('cover-back'));
  const front = printBoxMm(format, coverSpineSide('cover-front'));
  const spineX = b + w,
    frontX = spineX + s;
  const size = { w: frontX + w + b, h: h + 2 * b };
  const endpaper = { w: w + 2 * b, h: h + 2 * b };
  return {
    size,
    trim: { x: b, y: b, w: 2 * w + s, h },
    folds: s > 0 ? [spineX, frontX] : [spineX],
    back: { x: 0, y: 0, w: back.w, h: back.h },
    front: { x: frontX, y: 0, w: front.w, h: front.h },
    spine: s > 0 ? { x: spineX, y: 0, w: s, h: size.h } : null,
    spineFace: s > 0 ? { x: spineX, y: b, w: s, h } : null,
    frontInside: { box: { x: 0, y: 0, ...endpaper }, clip: { x: 0, y: 0, w: spineX - glue, h: size.h } },
    backInside: {
      box: { x: frontX - b, y: 0, ...endpaper },
      clip: { x: frontX + glue, y: 0, w: size.w - frontX - glue, h: size.h },
    },
  };
}
