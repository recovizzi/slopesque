// The page blocks of a reading, pure: the sheets shown on each side (they settle to their new heights after a turn)
// and the dimming of the page not looked at (portrait), each with its speed.
import { sheetsBySide, type BookDims } from '../book/layout.js';
import { smoothDamp } from '../math.js';

/** How dark the page not looked at gets (portrait). */
const DIM = 0.45;

type Sides = { left: number; right: number };

export interface BlocksGoal {
  /** The leaf the book is open at (the blocks' target heights). */
  left: number;
  portrait: boolean;
  focus: 'left' | 'right';
  blockSettleMs: number;
  portraitPanMs: number;
}

export class Blocks {
  /** The blocks' sheets as shown (they settle after a turn). */
  shown: Sides;
  dim: Sides = { left: 0, right: 0 };
  private shownV: Sides = { left: 0, right: 0 };
  private dimV: Sides = { left: 0, right: 0 };

  constructor(private readonly d: BookDims) {
    this.shown = sheetsBySide(d, 0);
  }

  /** Straight to the blocks of a position, nothing in motion. */
  reset(position: number): void {
    this.shown = sheetsBySide(this.d, position);
    this.shownV = { left: 0, right: 0 };
  }

  /** The blocks settle to their new heights; the page not looked at darkens (portrait). */
  settle(g: BlocksGoal, ms: number): void {
    const target = sheetsBySide(this.d, g.left);
    for (const side of ['left', 'right'] as const) {
      const s = smoothDamp(this.shown[side], target[side], this.shownV[side], g.blockSettleMs / 3, ms);
      this.shown[side] = s.value;
      this.shownV[side] = s.velocity;
      const open = g.left > 0 && g.left < this.d.leaves;
      const goal = g.portrait && open && g.focus !== side ? DIM : 0;
      const k = smoothDamp(this.dim[side], goal, this.dimV[side], g.portraitPanMs / 3, ms);
      this.dim[side] = k.value;
      this.dimV[side] = k.velocity;
    }
  }

  /** Something moves (the loop must go on): a block not at its height, or still in motion. */
  moving(left: number): boolean {
    const target = sheetsBySide(this.d, left);
    if (Math.abs(this.shown.left - target.left) > 1e-4 || Math.abs(this.shown.right - target.right) > 1e-4) return true;
    return !!(this.shownV.left || this.shownV.right || this.dimV.left || this.dimV.right);
  }
}
