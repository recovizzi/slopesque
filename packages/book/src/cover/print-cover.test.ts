// The printer's cover in one piece (F-193, T-262, TESTS.md X-P4): its parts in the spec's order, their widths adding
// up to the sheet's, the spine from the sheets and the printer's figures, the covers' surfaces as the editor draws
// them, a thicker book widening the spine alone.
import { describe, expect, it } from 'vitest';
import { COVER_GEOMETRY, coverMarks, makeFormat, sheetCount, TRIM_MM } from '../geometry.js';
import { coverSpineMm, coverTemplate, PRINT_PAPER_MM, type CoverTemplate } from './print-cover.js';
import { HARDCOVER } from '../schema/format.js';

const HARD = { binding: HARDCOVER, cover: COVER_GEOMETRY };

const SQUARE = makeFormat('square', 'print');
const template = (interior: number, paperMm = PRINT_PAPER_MM, boardMm = COVER_GEOMETRY.boardMm) =>
  coverTemplate(SQUARE, HARD, { sheets: sheetCount(interior), paperMm, boardMm });
const widths = (t: CoverTemplate) => t.parts.map(p => `${p.part}:${p.w.toFixed(3)}`);
const close = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-9);

describe('the printer’s cover in one piece', () => {
  it('goes flap, back cover, hinge, spine, hinge, front cover, flap — 15 mm flaps, the parts filling the sheet', () => {
    const t = template(24);
    expect(t.parts.map(p => p.part)).toEqual(['flap', 'back', 'hinge', 'spine', 'hinge', 'front', 'flap']);
    expect(t.parts[0].w).toBe(15);
    expect(t.parts[6].w).toBe(15);
    expect(t.parts[2].w).toBe(COVER_GEOMETRY.hingeMm);
    let x = 0;
    for (const p of t.parts) {
      close(p.x, x);
      x += p.w;
    }
    close(x, t.size.w);
    // the board: the finished page and its overhang on the top, the bottom and the fore-edge
    const face = { w: TRIM_MM.square.w + 3.5, h: TRIM_MM.square.h + 7 };
    close(t.size.h, face.h + 2 * 15);
    close(t.spineFace.h, face.h);
    close(t.spineFace.y, 15);
  });

  it('places each cover’s whole surface as the editor draws it, the hinges its bands along the spine', () => {
    const t = template(24);
    const back = coverMarks(SQUARE, HARD, 'cover-back');
    const front = coverMarks(SQUARE, HARD, 'cover-front');
    expect(t.back).toEqual({ x: 0, y: 0, ...back.surface });
    expect(t.front).toEqual({ x: t.spine.x + t.spine.w, y: 0, ...front.surface });
    expect(t.parts[2].x).toBe(back.hinge!.x);
    close(t.parts[4].x, t.front.x + front.hinge!.x);
    close(t.spine.x, t.back.w);
  });

  it('is 2 × (board + flap) + 2 × hinge + spine wide, the spine sheets × paper + 2 × board (X-P4)', () => {
    for (const interior of [4, 12, 48, 120])
      for (const [paper, board] of [
        [0.1, 2.5],
        [0.15, 2],
      ]) {
        const t = template(interior, paper, board);
        const spine = sheetCount(interior) * paper + 2 * board;
        close(coverSpineMm({ sheets: sheetCount(interior), paperMm: paper, boardMm: board }), spine);
        close(t.spine.w, spine);
        const plate = t.parts[1].w;
        close(t.size.w, 2 * (plate + 15) + 2 * COVER_GEOMETRY.hingeMm + spine);
      }
  });

  it('a book of 24 then 48 interior pages: the spine 12 sheets wider, the rest unchanged (F-193)', () => {
    const thin = template(24),
      thick = template(48);
    close(thick.spine.w - thin.spine.w, 12 * PRINT_PAPER_MM);
    close(thick.size.w - thin.size.w, 12 * PRINT_PAPER_MM);
    const others = (t: CoverTemplate) => widths(t).filter(w => !w.startsWith('spine'));
    expect(others(thick)).toEqual(others(thin));
    expect(thick.size.h).toBe(thin.size.h);
    expect(thick.back).toEqual(thin.back);
    close(thick.front.x - thin.front.x, 12 * PRINT_PAPER_MM);
    expect({ ...thick.front, x: 0 }).toEqual({ ...thin.front, x: 0 });
  });

  it('folds over the boards’ edges, the hinges and the spine, and along the boards’ top and bottom', () => {
    const t = template(24);
    expect(t.folds.x).toEqual(t.parts.slice(1).map(p => p.x));
    expect(t.folds.y).toEqual([15, t.size.h - 15]);
  });
});
