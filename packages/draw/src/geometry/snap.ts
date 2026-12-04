// Snapping (design.md § 1, spec « Grille, aimantation et repères »): a moved box, or a point being drawn, snaps on
// each axis to the smart guides first — the edges and centres of the other layers and of the canvas, within a
// tolerance given in screen pixels — and else to the grid (step 16 by default) by its nearest edge. The result is the
// delta to apply and the guide lines to draw. Ctrl (no snapping) is the caller's: it does not call this.
import type { Size } from '../formats.js';
import type { Pt, Rect } from '../types.js';

/** A guide line, document pixels: axis 'x' is a vertical line at x = at, from y = from to y = to; 'y' horizontal. */
export interface Guide {
  axis: 'x' | 'y';
  at: number;
  from: number;
  to: number;
}

export interface SnapOptions {
  /** The grid's step when the grid snaps (« invisible » or « visible »), else null. */
  grid: number | null;
  /** The smart guides on. */
  guides: boolean;
  /** The other layers' boxes (canvas plane). */
  others: readonly Rect[];
  canvas: Size;
  /** How near a guide snaps, in screen pixels, and the zoom (screen px per document px). */
  tolerance: number;
  zoom: number;
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guide[];
}

/** The default tolerance of the smart guides (screen px) and the default grid step. */
export const SNAP_TOLERANCE = 6;
export const GRID_STEP = 16;

export const snapToGrid = (v: number, step: number) => Math.round(v / step) * step;

/** An angle (degrees) by steps (Maj while turning: 15°). */
export const snapAngle = (deg: number, step = 15) => Math.round(deg / step) * step;

type Axis = 'x' | 'y';
const lines = (r: Rect, a: Axis) => {
  const s = a === 'x' ? r.x : r.y;
  const l = a === 'x' ? r.w : r.h;
  return l === 0 ? [s] : [s, s + l / 2, s + l];
};
const span = (r: Rect, a: Axis): [number, number] => (a === 'x' ? [r.y, r.y + r.h] : [r.x, r.x + r.w]);

/** The delta on one axis, and whether a guide gave it (else the grid, or nothing). */
function snapAxis(box: Rect, a: Axis, o: SnapOptions, targets: readonly Rect[]) {
  const tol = o.tolerance / o.zoom;
  const mine = lines(box, a);
  let best: number | null = null;
  if (o.guides)
    for (const t of targets)
      for (const v of lines(t, a))
        for (const m of mine)
          if (Math.abs(v - m) <= tol && (best === null || Math.abs(v - m) < Math.abs(best))) best = v - m;
  if (best !== null) return { d: best, guided: true };
  if (!o.grid) return { d: 0, guided: false };
  const s = a === 'x' ? box.x : box.y;
  const e = s + (a === 'x' ? box.w : box.h);
  const ds = snapToGrid(s, o.grid) - s;
  const de = snapToGrid(e, o.grid) - e;
  return { d: Math.abs(ds) <= Math.abs(de) ? ds : de, guided: false };
}

/** The guides of the snapped box on one axis: every target line it now lies on, across both. */
function guidesOn(box: Rect, a: Axis, targets: readonly Rect[]): Guide[] {
  const mine = lines(box, a);
  const [b0, b1] = span(box, a);
  const out: Guide[] = [];
  for (const t of targets) {
    const [t0, t1] = span(t, a);
    for (const v of lines(t, a))
      if (mine.some(m => Math.abs(m - v) < 1e-6))
        out.push({ axis: a, at: v, from: Math.min(b0, t0), to: Math.max(b1, t1) });
  }
  return out;
}

const dedupe = (gs: Guide[]) => {
  const seen = new Set<string>();
  return gs.filter(g => {
    const k = `${g.axis}:${g.at}:${g.from}:${g.to}`;
    return !seen.has(k) && !!seen.add(k);
  });
};

/** The delta that snaps a moved box (canvas plane), and the guides to draw. */
export function snapBox(box: Rect, o: SnapOptions): SnapResult {
  const targets = [...o.others, { x: 0, y: 0, w: o.canvas.width, h: o.canvas.height }];
  const x = snapAxis(box, 'x', o, targets);
  const y = snapAxis(box, 'y', o, targets);
  const moved = { ...box, x: box.x + x.d, y: box.y + y.d };
  const guides = [
    ...(x.guided ? guidesOn(moved, 'x', targets) : []),
    ...(y.guided ? guidesOn(moved, 'y', targets) : []),
  ];
  return { dx: x.d, dy: y.d, guides: dedupe(guides) };
}

/** A point being drawn, snapped (to the others' and the canvas' edges and centres, else to the grid). */
export function snapPoint(p: Pt, o: SnapOptions): Pt & { guides: Guide[] } {
  const r = snapBox({ x: p.x, y: p.y, w: 0, h: 0 }, o);
  return { x: p.x + r.dx, y: p.y + r.dy, guides: r.guides };
}
