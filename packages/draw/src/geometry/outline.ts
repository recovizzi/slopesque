// The outline of a freehand stroke (perfect-freehand): a polygon around its points, drawn as a smooth closed curve —
// a quadratic through the midpoints of the polygon's sides, the polygon's corners as control points, written as cubic
// nodes (each node a midpoint, its two handles opposite and equal: « symmetric »). One geometry for everything: the
// engine draws its `d`, the bounds measure it, « Mixer » keeps it as a path, the SVG writes it.
// An ink stroke has a pen's shape (thinning by simulated pressure, tapered ends); a mask stroke (the eraser) a round,
// even one, its soft edge given by `feather` (a blur, local pixels) from its hardness.
import { getStroke, type StrokeOptions } from 'perfect-freehand';
import type { InkStroke, MaskStroke, Path, PathNode, Pt, Subpath } from '../types.js';
import { pathD } from './bezier.js';
import { IDENTITY_MATRIX, type Matrix } from './matrix.js';

/** The brush's defaults (`InkStroke.smoothing`, `thinning`). */
export const INK_DEFAULTS = { smoothing: 0.5, thinning: 0.55 } as const;

/** The geometry of an ink stroke (its points: the layer's local plane). */
export type InkShape = Pick<InkStroke, 'pts' | 'size' | 'smoothing' | 'thinning'>;
/** The geometry of a mask stroke. */
export type MaskShape = Pick<MaskStroke, 'pts' | 'size' | 'hardness'>;

/** The length of a polyline (x, y pairs). */
export function polylineLength(pts: readonly number[]): number {
  let n = 0;
  for (let i = 2; i + 1 < pts.length; i += 2) n += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]) || 0;
  return n;
}

/** perfect-freehand's options for an ink stroke; `last`: the stroke is finished (false while it is drawn). Its ends
 *  taper over 1.2 and 1.6 sizes, less on a short stroke (a click: a round dot). */
export function inkOptions(s: InkShape, last: boolean): StrokeOptions {
  const length = polylineLength(s.pts);
  return {
    size: s.size,
    thinning: s.thinning,
    smoothing: s.smoothing,
    streamline: 0.35 + s.smoothing * 0.45,
    simulatePressure: true,
    last,
    start: { taper: Math.min(s.size * 1.2, length * 0.4), cap: true },
    end: { taper: Math.min(s.size * 1.6, length * 0.5), cap: true },
  };
}

/** perfect-freehand's options for a mask stroke: round, even, no taper. */
export const maskOptions = (s: Omit<MaskShape, 'pts'>, last: boolean): StrokeOptions => ({
  size: s.size,
  thinning: 0,
  smoothing: 0.5,
  streamline: 0.5,
  simulatePressure: false,
  last,
  start: { cap: true, taper: 0 },
  end: { cap: true, taper: 0 },
});

/** x, y pairs as perfect-freehand's points (non-finite pairs left out). */
function pairs(pts: readonly number[]): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < pts.length; i += 2)
    if (Number.isFinite(pts[i]) && Number.isFinite(pts[i + 1])) out.push([pts[i], pts[i + 1]]);
  return out;
}

/** The outline polygon of points (empty without points). */
export function outlinePolygon(pts: readonly number[], options: StrokeOptions): Pt[] {
  const input = pairs(pts);
  if (!input.length) return [];
  return getStroke(input, options).map(([x, y]) => ({ x, y }));
}

const mid = (a: Pt, b: Pt): Pt => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

/** A polygon as its smooth closed curve (null below 3 corners): node i at the middle of side (i, i + 1), the
 *  quadratic of control point i + 1 to the next node written as a cubic (handles at 2/3 towards the control). */
export function smoothClosed(poly: readonly Pt[]): Subpath | null {
  const n = poly.length;
  if (n < 3) return null;
  const nodes: PathNode[] = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const p = mid(a, b);
    // the incoming quadratic's control is a, the outgoing one's b: handles 2/3 of the way, opposite and equal
    nodes.push({
      p,
      in: { x: ((a.x - p.x) * 2) / 3, y: ((a.y - p.y) * 2) / 3 },
      out: { x: ((b.x - p.x) * 2) / 3, y: ((b.y - p.y) * 2) / 3 },
      kind: 'symmetric',
    });
  }
  return { nodes, closed: true };
}

const inkPaths = new WeakMap<InkStroke, Path>();

/** The finished outline polygon of an ink stroke (local plane). */
export const inkPolygon = (s: InkShape, last = true): Pt[] => outlinePolygon(s.pts, inkOptions(s, last));

/** An ink stroke as a filled path (its id and colour; no subpath when it has no outline), kept per stroke object. */
export function inkStrokePath(s: InkStroke): Path {
  const known = inkPaths.get(s);
  if (known) return known;
  const sub = smoothClosed(inkPolygon(s));
  const path: Path = { id: s.id, subpaths: sub ? [sub] : [], fill: s.colour, stroke: null, rule: 'nonzero' };
  inkPaths.set(s, path);
  return path;
}

/** The stroke moved by (dx, dy) in its plane: its points shifted, its known outline moved with them (perfect-freehand
 *  does not depend on where a stroke lies), so a layer recentred does not compute its outlines again. */
export function shiftInkStroke(s: InkStroke, dx: number, dy: number): InkStroke {
  const moved: InkStroke = { ...s, pts: s.pts.map((v, i) => v + (i % 2 ? dy : dx)) };
  const known = inkPaths.get(s);
  if (known) inkPaths.set(moved, transformNodes(known, dx, dy));
  return moved;
}

const transformNodes = (p: Path, dx: number, dy: number): Path => ({
  ...p,
  subpaths: p.subpaths.map(sub => ({
    closed: sub.closed,
    nodes: sub.nodes.map(n => ({ ...n, p: { x: n.p.x + dx, y: n.p.y + dy } })),
  })),
});

/** The SVG path data of a stroke's outline through a matrix ('' when it has none); `last` false: while drawn. */
export function inkOutlineD(s: InkShape, m: Matrix = IDENTITY_MATRIX, last = true): string {
  const sub = smoothClosed(inkPolygon(s, last));
  return sub ? pathD({ id: '', subpaths: [sub], fill: null, stroke: null, rule: 'nonzero' }, m) : '';
}

/** A mask stroke's outline: its polygon, its curve's path data, and its soft edge — a blur (a Gaussian's standard
 *  deviation, CSS `blur()`'s length) in local pixels: 0 when hard, half the size when hardness is 0. */
export interface MaskOutline {
  polygon: Pt[];
  d: string;
  feather: number;
}

/** A mask stroke's soft edge (local px): a blur's standard deviation, (1 − hardness) × size / 2. */
export const maskFeather = (s: Pick<MaskShape, 'hardness' | 'size'>) =>
  ((1 - Math.max(0, Math.min(1, s.hardness))) * s.size) / 2;

export function maskOutline(s: MaskShape, m: Matrix = IDENTITY_MATRIX, last = true): MaskOutline {
  const polygon = outlinePolygon(s.pts, maskOptions(s, last));
  const sub = smoothClosed(polygon);
  const d = sub ? pathD({ id: '', subpaths: [sub], fill: null, stroke: null, rule: 'nonzero' }, m) : '';
  return { polygon, d, feather: maskFeather(s) };
}

/** The point is inside the polygon (non-zero winding), or nearer than `tolerance` to one of its sides. */
export function polygonHit(poly: readonly Pt[], p: Pt, tolerance = 0): boolean {
  const n = poly.length;
  if (!n) return false;
  let winding = 0;
  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    if (tolerance > 0 && segmentDistance(a, b, p) <= tolerance) return true;
    const cross = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
    if (a.y <= p.y) {
      if (b.y > p.y && cross > 0) winding++;
    } else if (b.y <= p.y && cross < 0) winding--;
  }
  return winding !== 0;
}

function segmentDistance(a: Pt, b: Pt, p: Pt): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y);
}
