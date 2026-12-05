// The eases of an evolution (openspec add-draw-motion, design.md § 5): six, set on the passage's first step — Douce
// (the default, CSS `ease-in-out`), Régulière (linear), Accélère (`ease-in`), Ralentit (`ease-out`), Rebond (it
// overshoots by about 10 % and comes back) and D'un coup (a hold: the start until the next step's frame, the end on
// it). A curve is a CSS `cubic-bezier`, solved as browsers do: Newton's method on x, bisection when it stalls.
import type { Ease } from '../types.js';

/** A cubic Bézier from (0, 0) to (1, 1) through its two control points: [x1, y1, x2, y2]. */
export type BezierCurve = readonly [number, number, number, number];

/** The curve of each ease (`hold` has none: a step). The editor draws them (`EaseCurve`). */
export const EASE_CURVES: Readonly<Record<Exclude<Ease, 'hold'>, BezierCurve>> = {
  smooth: [0.42, 0, 0.58, 1],
  linear: [0, 0, 1, 1],
  in: [0.42, 0, 1, 1],
  out: [0, 0, 0.58, 1],
  back: [0.34, 1.56, 0.64, 1],
};

/** The same ease played backwards (Inverser, a return of « Aller-retour »): Accélère ↔ Ralentit, the others kept. */
export const mirrorEase = (e: Ease): Ease => (e === 'in' ? 'out' : e === 'out' ? 'in' : e);

/** One coordinate of the curve at its parameter s (control values c1, c2; ends 0 and 1). */
const coord = (c1: number, c2: number, s: number) => {
  const u = 1 - s;
  return 3 * u * u * s * c1 + 3 * u * s * s * c2 + s * s * s;
};
const slope = (c1: number, c2: number, s: number) => {
  const u = 1 - s;
  return 3 * u * u * c1 + 6 * u * s * (c2 - c1) + 3 * s * s * (1 - c2);
};

/** The parameter s where the curve's x is `x` (x in [0, 1]; the x controls in [0, 1] make x(s) monotonic). */
function solveX(x1: number, x2: number, x: number): number {
  let s = x;
  for (let i = 0; i < 8; i++) {
    const err = coord(x1, x2, s) - x;
    if (Math.abs(err) < 1e-7) return s;
    const d = slope(x1, x2, s);
    if (Math.abs(d) < 1e-6) break;
    s -= err / d;
  }
  let lo = 0;
  let hi = 1;
  s = x;
  for (let i = 0; i < 60 && hi - lo > 1e-9; i++) {
    if (coord(x1, x2, s) < x) lo = s;
    else hi = s;
    s = (lo + hi) / 2;
  }
  return s;
}

/** The value of a cubic Bézier ease at progress p in [0, 1] (exactly 0 and 1 at the ends). */
export function bezierAt(c: BezierCurve, p: number): number {
  if (p <= 0) return 0;
  if (p >= 1) return 1;
  const [x1, y1, x2, y2] = c;
  if (x1 === y1 && x2 === y2) return p;
  return coord(y1, y2, solveX(x1, x2, p));
}

/** The eased progress `e` of a passage at its progress p (by the time, in [0, 1]): exactly 0 at its start and 1 at
 *  its end; « D'un coup » 0 until the end; « Rebond » goes past 1 (each field bounds itself). */
export function easeAt(ease: Ease, p: number): number {
  if (ease === 'hold') return p >= 1 ? 1 : 0;
  return bezierAt(EASE_CURVES[ease], p);
}
