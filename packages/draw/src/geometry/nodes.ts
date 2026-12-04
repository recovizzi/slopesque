// Editing a path's nodes (the Points tool), pure: move a point (its handles follow, being relative), move a handle
// (the node's kind keeps its constraint: a smooth node keeps its two handles aligned, a symmetric one mirrored), set
// a node's kind, insert a node on a segment (de Casteljau: the curve does not change), delete one, open or close a
// subpath. Each returns a new Path, or the same one when nothing changes; positions are in the layer's local plane.
import type { NodeKind, Path, PathNode, Pt, Subpath } from '../types.js';
import { dist, segmentOf, splitCubic } from './bezier.js';

/** A node of a vector layer: its path (by id), its subpath and node indexes. */
export interface NodeRef {
  item: string;
  sub: number;
  node: number;
}

const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const len = (v: Pt) => Math.hypot(v.x, v.y);
const scale = (v: Pt, k: number): Pt => ({ x: v.x * k, y: v.y * k });
const same = (a: Pt | null, b: Pt | null) => a === b || (!!a && !!b && a.x === b.x && a.y === b.y);

function withNode(path: Path, s: number, i: number, f: (n: PathNode) => PathNode): Path {
  const sp = path.subpaths[s];
  const n = sp?.nodes[i];
  if (!n) return path;
  const next = f(n);
  if (next === n) return path;
  const nodes = sp.nodes.slice();
  nodes[i] = next;
  return withSubpath(path, s, { ...sp, nodes });
}

function withSubpath(path: Path, s: number, sp: Subpath): Path {
  const subpaths = path.subpaths.slice();
  subpaths[s] = sp;
  return { ...path, subpaths };
}

/** The opposite handle under a node kind's constraint, `h` being the handle just set. */
function opposite(kind: NodeKind, h: Pt | null, other: Pt | null): Pt | null {
  if (kind === 'corner' || !h || len(h) === 0) return other;
  if (kind === 'symmetric') return scale(h, -1);
  const l = other ? len(other) : len(h);
  return scale(h, -l / len(h));
}

/** The node at `p` (its handles follow). */
export const moveNode = (path: Path, s: number, i: number, p: Pt): Path =>
  withNode(path, s, i, n => (same(n.p, p) ? n : { ...n, p }));

/** One handle at the absolute local point `at` (on the node itself: no handle); the other follows the kind. */
export function moveHandle(path: Path, s: number, i: number, which: 'in' | 'out', at: Pt): Path {
  return withNode(path, s, i, n => {
    const rel = sub(at, n.p);
    const h = len(rel) < 1e-9 ? null : rel;
    const other = which === 'in' ? n.out : n.in;
    const o = opposite(n.kind, h, other);
    const next = which === 'in' ? { ...n, in: h, out: o } : { ...n, out: h, in: o };
    return same(next.in, n.in) && same(next.out, n.out) ? n : next;
  });
}

/** A node's kind; smooth and symmetric align its handles (`out` leads), and a node without handles gets some along
 *  its neighbours (a third of the way to each). */
export function setNodeKind(path: Path, s: number, i: number, kind: NodeKind): Path {
  const sp = path.subpaths[s];
  return withNode(path, s, i, n => {
    if (n.kind === kind) return n;
    if (kind === 'corner') return { ...n, kind };
    let { in: hin, out: hout } = n;
    if (!hin && !hout) {
      const count = sp.nodes.length;
      const prev = sp.nodes[i - 1] ?? (sp.closed ? sp.nodes[count - 1] : null);
      const next = sp.nodes[i + 1] ?? (sp.closed ? sp.nodes[0] : null);
      const a = prev?.p ?? n.p;
      const b = next?.p ?? n.p;
      const dir = sub(b, a);
      if (len(dir) === 0) return { ...n, kind };
      const unit = scale(dir, 1 / len(dir));
      hout = scale(unit, (next ? dist(n.p, b) : dist(n.p, a)) / 3);
      hin = scale(unit, -(prev ? dist(n.p, a) : dist(n.p, b)) / 3);
    }
    const lead = hout ?? (hin ? scale(hin, -1) : null);
    const out = hout ?? lead;
    return { ...n, kind, out, in: opposite(kind, out, hin) };
  });
}

/** A node inserted on segment `seg` (from node seg to the next) at t, the curve unchanged. */
export function insertNode(path: Path, s: number, seg: number, t: number): Path {
  const sp = path.subpaths[s];
  if (!sp) return path;
  const count = sp.nodes.length;
  const j = (seg + 1) % count;
  const a = sp.nodes[seg];
  const b = sp.nodes[j];
  if (!a || !b || (!sp.closed && seg >= count - 1) || t <= 0 || t >= 1) return path;
  const sg = segmentOf(a, b);
  const nodes = sp.nodes.slice();
  if (sg.line) {
    const p = { x: a.p.x + (b.p.x - a.p.x) * t, y: a.p.y + (b.p.y - a.p.y) * t };
    nodes.splice(seg + 1, 0, { p, in: null, out: null, kind: 'corner' });
  } else {
    const { first, second, point } = splitCubic(sg, t);
    const rel = (q: Pt, o: Pt) => (dist(q, o) < 1e-9 ? null : sub(q, o));
    nodes[seg] = { ...a, out: rel(first.p1, a.p) };
    nodes[j] = { ...b, in: rel(second.p2, b.p) };
    nodes.splice(seg + 1, 0, { p: point, in: rel(first.p2, point), out: rel(second.p1, point), kind: 'smooth' });
  }
  return withSubpath(path, s, { ...sp, nodes });
}

/** A node removed; a subpath left with one node is removed, and a path without subpaths gives null. */
export function deleteNode(path: Path, s: number, i: number): Path | null {
  const sp = path.subpaths[s];
  if (!sp?.nodes[i]) return path;
  const nodes = sp.nodes.filter((_, k) => k !== i);
  if (nodes.length >= 2) return withSubpath(path, s, { ...sp, nodes, closed: sp.closed && nodes.length > 2 });
  const subpaths = path.subpaths.filter((_, k) => k !== s);
  return subpaths.length ? { ...path, subpaths } : null;
}

/** A subpath closed or opened. */
export function setClosed(path: Path, s: number, closed: boolean): Path {
  const sp = path.subpaths[s];
  if (!sp || sp.closed === closed || (closed && sp.nodes.length < 2)) return path;
  return withSubpath(path, s, { ...sp, closed });
}
