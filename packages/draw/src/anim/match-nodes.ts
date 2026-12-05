// The subpath work of the matching (anim/match.ts, design.md § 5.3): areas and centres, the direction turned over,
// nodes added without changing the curve — shared among the segments in proportion to their lengths (the largest
// remainders), a segment getting m nodes cut into m + 1 equal parts by de Casteljau (`insertNode`): the original nodes
// stay, the corners do not slide — and the start point of a closed subpath found by least squares, centres taken out.
import { cubicAt, segments } from '../geometry/bezier.js';
import { insertNode } from '../geometry/nodes.js';
import type { Path, PathNode, Pt, Subpath } from '../types.js';

/** The centre of the nodes' box. */
export function centreOf(nodes: readonly PathNode[]): Pt {
  if (!nodes.length) return { x: 0, y: 0 };
  const xs = nodes.map(n => n.p.x);
  const ys = nodes.map(n => n.p.y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

/** The signed area of the polygon of the nodes (shoelace; > 0 clockwise on the screen, y down). */
export function signedArea(s: Subpath): number {
  let a = 0;
  const n = s.nodes;
  for (let i = 0; i < n.length; i++) {
    const p = n[i].p;
    const q = n[(i + 1) % n.length].p;
    a += p.x * q.y - q.x * p.y;
  }
  return a / 2;
}

/** The size of a subpath: its area when closed, its box's otherwise. */
export function area(s: Subpath): number {
  if (s.closed) return Math.abs(signedArea(s));
  const xs = s.nodes.map(n => n.p.x);
  const ys = s.nodes.map(n => n.p.y);
  return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
}

/** The same subpath drawn the other way (nodes in the reverse order, each one's handles swapped). */
export const reverseSubpath = (s: Subpath): Subpath => ({
  closed: s.closed,
  nodes: s.nodes
    .slice()
    .reverse()
    .map(n => ({ ...n, in: n.out, out: n.in })),
});

/** A segment's length, approximately (a polyline of 8 pieces). */
function segmentLength(s: ReturnType<typeof segments>[number]): number {
  let len = 0;
  let prev = s.p0;
  for (let k = 1; k <= 8; k++) {
    const p = s.line
      ? { x: s.p0.x + ((s.p3.x - s.p0.x) * k) / 8, y: s.p0.y + ((s.p3.y - s.p0.y) * k) / 8 }
      : cubicAt(s, k / 8);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}

/** How many nodes each segment receives: k shared in proportion to the lengths, the largest remainders first. */
function shares(lengths: readonly number[], k: number): number[] {
  const total = lengths.reduce((a, b) => a + b, 0);
  const quotas = lengths.map(l => (total > 0 ? (k * l) / total : k / lengths.length));
  const out = quotas.map(Math.floor);
  let rest = k - out.reduce((a, b) => a + b, 0);
  const order = quotas.map((q, i) => ({ i, r: q - Math.floor(q) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (let j = 0; rest > 0; j = (j + 1) % order.length, rest--) out[order[j].i]++;
  return out;
}

/** The subpath with k more nodes, its curve unchanged (a lone node: copies of it). */
export function addNodes(s: Subpath, k: number): Subpath {
  if (k <= 0) return s;
  const segs = segments(s);
  if (!segs.length) {
    const n = s.nodes[0];
    return { ...s, nodes: [...s.nodes, ...Array.from({ length: k }, () => ({ ...n, in: null, out: null }))] };
  }
  const m = shares(segs.map(segmentLength), k);
  let path: Path = { id: '', subpaths: [s], fill: null, stroke: null, rule: 'nonzero' };
  // from the last segment to the first: the earlier segments keep their indices
  for (let seg = segs.length - 1; seg >= 0; seg--)
    for (let j = 0; j < m[seg]; j++) path = insertNode(path, 0, seg + j, 1 / (m[seg] + 1 - j));
  return path.subpaths[0];
}

/** `b` (closed, as many nodes as `a`) started at the node that brings its points nearest to `a`'s, centres out. */
export function alignStart(a: Subpath, b: Subpath): Subpath {
  const n = a.nodes.length;
  if (n !== b.nodes.length || n < 2) return b;
  const ca = centreOf(a.nodes);
  const cb = centreOf(b.nodes);
  let best = 0;
  let cost = Infinity;
  for (let o = 0; o < n; o++) {
    let c = 0;
    for (let i = 0; i < n && c < cost; i++) {
      const p = a.nodes[i].p;
      const q = b.nodes[(i + o) % n].p;
      c += (p.x - ca.x - q.x + cb.x) ** 2 + (p.y - ca.y - q.y + cb.y) ** 2;
    }
    if (c < cost) [best, cost] = [o, c];
  }
  return best ? { ...b, nodes: [...b.nodes.slice(best), ...b.nodes.slice(0, best)] } : b;
}
