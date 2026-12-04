// Cubic Bézier paths: a subpath's segments (a node's `out` handle and the next node's `in` handle, relative to their
// points; a closed subpath has its closing segment), a point on a segment, de Casteljau's split, the exact bounds
// (also through an affine matrix: the transform of a Bézier is the Bézier of its transformed points), the nearest
// point of a path, and the SVG `d` string.
import type { Path, PathNode, Pt, Rect, Subpath } from '../types.js';
import { applyMatrix, type Matrix } from './matrix.js';

/** A cubic segment, absolute points. */
export interface Segment {
  p0: Pt;
  p1: Pt;
  p2: Pt;
  p3: Pt;
  /** Straight: neither handle. */
  line: boolean;
}

const add = (a: Pt, b: Pt | null): Pt => (b ? { x: a.x + b.x, y: a.y + b.y } : a);
export const lerp = (a: Pt, b: Pt, t: number): Pt => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The segment from node a to node b. */
export const segmentOf = (a: PathNode, b: PathNode): Segment => ({
  p0: a.p,
  p1: add(a.p, a.out),
  p2: add(b.p, b.in),
  p3: b.p,
  line: !a.out && !b.in,
});

/** The segments of a subpath, the closing one last; segment i goes from node i to node i + 1 (mod n). */
export function segments(sub: Subpath): Segment[] {
  const n = sub.nodes.length;
  const out: Segment[] = [];
  const count = sub.closed && n > 1 ? n : n - 1;
  for (let i = 0; i < count; i++) out.push(segmentOf(sub.nodes[i], sub.nodes[(i + 1) % n]));
  return out;
}

export function cubicAt(s: Segment, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * s.p0.x + b * s.p1.x + c * s.p2.x + d * s.p3.x, y: a * s.p0.y + b * s.p1.y + c * s.p2.y + d * s.p3.y };
}

/** De Casteljau at t: the two halves, and the new point with its handles (absolute). */
export function splitCubic(s: Segment, t: number) {
  const a = lerp(s.p0, s.p1, t);
  const b = lerp(s.p1, s.p2, t);
  const c = lerp(s.p2, s.p3, t);
  const ab = lerp(a, b, t);
  const bc = lerp(b, c, t);
  const m = lerp(ab, bc, t);
  return { first: { p0: s.p0, p1: a, p2: ab, p3: m }, second: { p0: m, p1: bc, p2: c, p3: s.p3 }, point: m };
}

/** The parameters in (0, 1) where one coordinate of the cubic has an extremum. */
function extrema(p0: number, p1: number, p2: number, p3: number): number[] {
  // derivative / 3: a t² + b t + c
  const a = -p0 + 3 * p1 - 3 * p2 + p3;
  const b = 2 * (p0 - 2 * p1 + p2);
  const c = p1 - p0;
  const roots: number[] = [];
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) > 1e-12) roots.push(-c / b);
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const q = Math.sqrt(disc);
      roots.push((-b + q) / (2 * a), (-b - q) / (2 * a));
    }
  }
  return roots.filter(t => t > 0 && t < 1);
}

/** The exact box of a path's geometry through a matrix (no stroke width); null without nodes. */
export function pathBounds(path: Path, m: Matrix): Rect | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const take = (p: Pt) => {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  };
  for (const sub of path.subpaths) {
    for (const n of sub.nodes) take(applyMatrix(m, n.p));
    for (const s of segments(sub)) {
      if (s.line) continue;
      const t: Segment = {
        p0: applyMatrix(m, s.p0),
        p1: applyMatrix(m, s.p1),
        p2: applyMatrix(m, s.p2),
        p3: applyMatrix(m, s.p3),
        line: false,
      };
      for (const u of [...extrema(t.p0.x, t.p1.x, t.p2.x, t.p3.x), ...extrema(t.p0.y, t.p1.y, t.p2.y, t.p3.y)])
        take(cubicAt(t, u));
    }
  }
  return x0 === Infinity ? null : { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const num = (n: number) => String(Math.round(n * 100) / 100);
const pt = (p: Pt) => `${num(p.x)} ${num(p.y)}`;

/** The SVG path data of a path (absolute commands, through a matrix): M, L, C, Z. */
export function pathD(path: Path, m: Matrix): string {
  const parts: string[] = [];
  for (const sub of path.subpaths) {
    if (!sub.nodes.length) continue;
    parts.push(`M${pt(applyMatrix(m, sub.nodes[0].p))}`);
    const segs = segments(sub);
    segs.forEach((s, i) => {
      const closing = sub.closed && i === segs.length - 1 && segs.length === sub.nodes.length;
      if (s.line) {
        if (!closing) parts.push(`L${pt(applyMatrix(m, s.p3))}`);
      } else parts.push(`C${pt(applyMatrix(m, s.p1))} ${pt(applyMatrix(m, s.p2))} ${pt(applyMatrix(m, s.p3))}`);
    });
    if (sub.closed) parts.push('Z');
  }
  return parts.join(' ');
}

export interface PathHit {
  sub: number;
  /** The segment: from node `seg` to the next. */
  seg: number;
  t: number;
  point: Pt;
  distance: number;
}

/** The point of a path nearest to p (its local plane): sampled, then refined; null without segments. */
export function nearestOnPath(path: Path, p: Pt): PathHit | null {
  let best: PathHit | null = null;
  path.subpaths.forEach((sub, si) =>
    segments(sub).forEach((s, i) => {
      const at = (t: number) => dist(cubicAt(s, t), p);
      let t0 = 0;
      for (let k = 1; k <= 32; k++) if (at(k / 32) < at(t0)) t0 = k / 32;
      for (let step = 1 / 64; step > 1e-5; step /= 2)
        for (const t of [t0 - step, t0 + step]) if (t >= 0 && t <= 1 && at(t) < at(t0)) t0 = t;
      const d = at(t0);
      if (!best || d < best.distance) best = { sub: si, seg: i, t: t0, point: cubicAt(s, t0), distance: d };
    }),
  );
  return best;
}
