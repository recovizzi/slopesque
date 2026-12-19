// The printer's cover in one piece (spec F-193, T-262): a generic case-wrap template, from left to right the flap, the
// back cover, its hinge, the spine, the front cover's hinge, the front cover and its flap, the flaps also above and
// below. Made of the two covers' drawings as they are — their whole surface: the board's face and its wrap on the
// three free edges (geometry.ts `coverMarks`) — on each side of the spine. The hinges are the bands of the faces along
// the spine (`hingeMm`: nothing important there), so a thicker book only widens the spine. The spine is the printer's:
// the sheets times the paper's thickness, plus the two boards, both figures the printer's own (to check with its
// template). Millimetres, from the sheet's top left corner.
import { coverMarks, type Casing, type Rect, type Size } from '../geometry.js';
import type { BookFormat } from '../schema/format.js';

/** A sheet of the printer's paper, by default (mm). */
export const PRINT_PAPER_MM = 0.1;

/** The figures the printer gives, within reason (mm), and the precision they are written at: a sheet of paper, a
 *  board, a page of a perfect bound book's paper. */
export const PRINT_PAPER_RANGE_MM = { min: 0.05, max: 0.5, step: 0.01 } as const;
export const PRINT_BOARD_RANGE_MM = { min: 0.5, max: 5, step: 0.1 } as const;
export const PRINT_PAGE_RANGE_MM = { min: 0.03, max: 0.25, step: 0.01 } as const;

export interface CoverPrintOptions {
  /** The book's sheets (two interior pages each). */
  sheets: number;
  /** A sheet's thickness. */
  paperMm: number;
  /** A board's thickness. */
  boardMm: number;
}

/** The spine's width: the sheets times the paper's thickness, plus the two boards. */
export const coverSpineMm = (o: CoverPrintOptions): number => o.sheets * o.paperMm + 2 * o.boardMm;

export type CoverPart = 'flap' | 'back' | 'hinge' | 'spine' | 'front';

export interface CoverTemplate {
  /** The whole sheet. */
  size: Size;
  /** Where each cover's whole surface goes (its board's face and its wrap). */
  back: Rect;
  front: Rect;
  /** The spine's band, from the top of the sheet to its bottom. */
  spine: Rect;
  /** The spine between the boards' top and bottom edges: where its own drawing goes. */
  spineFace: Rect;
  /** The parts across the sheet, from left to right (they add up to its width). */
  parts: { part: CoverPart; x: number; w: number }[];
  /** Where it folds: over the boards' edges, the hinges and the spine (x), along the boards' top and bottom (y). */
  folds: { x: number[]; y: number[] };
}

export function coverTemplate(format: BookFormat, casing: Casing, o: CoverPrintOptions): CoverTemplate {
  const back = coverMarks(format, casing, 'cover-back');
  const front = coverMarks(format, casing, 'cover-front');
  const spineW = coverSpineMm(o);
  const wrap = back.face.x;
  const face = back.face;
  const hinge = Math.min(casing.cover.hingeMm, face.w);
  const spineX = back.surface.w;
  const frontX = spineX + spineW;
  const size = { w: frontX + front.surface.w, h: back.surface.h };
  const parts: CoverTemplate['parts'] = [
    { part: 'flap', x: 0, w: wrap },
    { part: 'back', x: wrap, w: face.w - hinge },
    { part: 'hinge', x: spineX - hinge, w: hinge },
    { part: 'spine', x: spineX, w: spineW },
    { part: 'hinge', x: frontX, w: hinge },
    { part: 'front', x: frontX + hinge, w: face.w - hinge },
    { part: 'flap', x: frontX + face.w, w: size.w - frontX - face.w },
  ];
  return {
    size,
    back: { x: 0, y: 0, ...back.surface },
    front: { x: frontX, y: 0, ...front.surface },
    spine: { x: spineX, y: 0, w: spineW, h: size.h },
    spineFace: { x: spineX, y: face.y, w: spineW, h: face.h },
    parts,
    folds: { x: parts.slice(1).map(p => p.x), y: [face.y, face.y + face.h] },
  };
}
