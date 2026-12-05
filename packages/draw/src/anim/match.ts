// The points of a vector (or of a shape turning into another sort) from one step to the next (openspec
// add-draw-motion, design.md § 5.3). The common case is direct: the end is a copy of the start, the same paths and
// the same nodes, each point going to its partner. Otherwise: paths paired BY RANK (one without a partner shrinks
// into its centre, alpha → 0); in a pair, subpaths by AREA then CLOSENESS of their centres (greedy, the largest
// first; one without a partner shrinks into a point); their DIRECTION aligned (signed area; open ones: the smaller
// sum of distances); nodes ADDED to the poorer without changing its curve (match-nodes.ts); the START POINT of closed
// ones by least squares, centres taken out; an open subpath against a closed one FADES (both drawn, opacities
// crossed: `fades`, the banner says « Formes trop différentes : fondu »). Prepared once per couple of path lists
// (cached by their identity), mixed at each frame: points linearly, a missing handle as the zero vector (null when
// both are), each node's kind the start's until the end, paints in OKLab, the fill rule switching at the middle.
import { mixPaint, mixStroke, scaleAlpha } from '../colour-mix.js';
import type { Path, PathNode, Pt, Subpath } from '../types.js';
import { addNodes, alignStart, area, centreOf, reverseSubpath, signedArea } from './match-nodes.js';

/** Two paths of the same structure (subpaths, node counts, closed), point for point. */
interface Pair {
  a: Path;
  b: Path;
}

/** Two path lists made ready to mix. */
export interface PreparedPaths {
  pairs: Pair[];
  /** Subpaths that cannot morph (open against closed), as paths of their own, crossed in opacity. */
  fades: Pair[];
}

const sameStructure = (a: Path, b: Path) =>
  a.subpaths.length === b.subpaths.length &&
  a.subpaths.every((s, i) => s.closed === b.subpaths[i].closed && s.nodes.length === b.subpaths[i].nodes.length);

/** A subpath shrunk into a point: as many nodes, all on `at`, no handle. */
const collapsed = (s: Subpath, at: Pt): Subpath => ({
  closed: s.closed,
  nodes: s.nodes.map(n => ({ p: at, in: null, out: null, kind: n.kind })),
});

/** A path's centre (the centre of its nodes' box). */
const pathCentre = (p: Path): Pt => centreOf(p.subpaths.flatMap(s => s.nodes));

/** A path shrunk into its centre, unpainted (its partner fades out into it, or grows from it). */
const shrunk = (p: Path): Path => {
  const c = pathCentre(p);
  return { ...p, subpaths: p.subpaths.map(s => collapsed(s, c)), fill: null, stroke: null };
};

/** Two subpaths of the same openness made point for point: direction, node count, start point. */
function alignSubpaths(a: Subpath, b: Subpath): [Subpath, Subpath] {
  let bb = b;
  if (a.closed) {
    if (Math.sign(signedArea(a)) * Math.sign(signedArea(b)) < 0) bb = reverseSubpath(b);
  } else {
    const d = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y);
    const [a0, a1] = [a.nodes[0].p, a.nodes[a.nodes.length - 1].p];
    const [b0, b1] = [b.nodes[0].p, b.nodes[b.nodes.length - 1].p];
    if (d(a0, b1) + d(a1, b0) < d(a0, b0) + d(a1, b1)) bb = reverseSubpath(b);
  }
  const n = Math.max(a.nodes.length, bb.nodes.length);
  const aa = addNodes(a, n - a.nodes.length);
  bb = addNodes(bb, n - bb.nodes.length);
  return [aa, a.closed ? alignStart(aa, bb) : bb];
}

/** The subpaths of two paired paths paired (greedy, the largest first, by area then closeness): the morphing ones,
 *  and the open ↔ closed ones that fade. */
function pairSubpaths(a: Path, b: Path): { a: Subpath[]; b: Subpath[]; fades: [Subpath, Subpath][] } {
  const info = (s: Subpath) => ({ s, area: area(s), c: centreOf(s.nodes) });
  const as = a.subpaths.map(info).sort((x, y) => y.area - x.area);
  const left = b.subpaths.map(info);
  const all = [...as, ...left].map(x => x.c);
  const size = Math.max(1, Math.hypot(...[0, 1].map(k => spread(all.map(p => (k ? p.y : p.x))))));
  const out = { a: [] as Subpath[], b: [] as Subpath[], fades: [] as [Subpath, Subpath][] };
  for (const x of as) {
    let best = -1;
    let cost = Infinity;
    left.forEach((y, i) => {
      const c = Math.abs(Math.log((x.area + 1) / (y.area + 1))) + Math.hypot(x.c.x - y.c.x, x.c.y - y.c.y) / size;
      if (c < cost) [best, cost] = [i, c];
    });
    const y = best < 0 ? null : left.splice(best, 1)[0];
    const [sa, sb] = y ? [x.s, y.s] : [x.s, collapsed(x.s, x.c)];
    if (sa.closed !== sb.closed) out.fades.push([sa, sb]);
    else push(out, alignSubpaths(sa, sb));
  }
  for (const y of left) push(out, alignSubpaths(collapsed(y.s, y.c), y.s));
  return out;
}
const spread = (xs: number[]) => (xs.length ? Math.max(...xs) - Math.min(...xs) : 0);
const push = (out: { a: Subpath[]; b: Subpath[] }, [x, y]: [Subpath, Subpath]) => {
  out.a.push(x);
  out.b.push(y);
};

/** Two path lists prepared to mix (computed once per couple). */
function prepare(a: readonly Path[], b: readonly Path[]): PreparedPaths {
  const pairs: Pair[] = [];
  const fades: Pair[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const pa = a[i] ?? shrunk(b[i]);
    const pb = b[i] ?? shrunk(a[i]);
    if (sameStructure(pa, pb)) {
      pairs.push({ a: pa, b: pb });
      continue;
    }
    const s = pairSubpaths(pa, pb);
    if (s.a.length) pairs.push({ a: { ...pa, subpaths: s.a }, b: { ...pb, id: pa.id, subpaths: s.b } });
    s.fades.forEach(([x, y], k) => {
      const id = `${pa.id}~${k}`;
      fades.push({ a: { ...pa, id, subpaths: [x] }, b: { ...pb, id, subpaths: [y] } });
    });
  }
  return { pairs, fades };
}

const prepared = new WeakMap<readonly Path[], WeakMap<readonly Path[], PreparedPaths>>();

/** Two path lists prepared to mix, cached by their identity (a step's paths are the same objects frame after frame). */
export function preparePaths(a: readonly Path[], b: readonly Path[]): PreparedPaths {
  let byB = prepared.get(a);
  if (!byB) prepared.set(a, (byB = new WeakMap()));
  let p = byB.get(b);
  if (!p) byB.set(b, (p = prepare(a, b)));
  return p;
}

/** Do some subpaths of these two lists fade instead of morphing (« Formes trop différentes : fondu »)? */
export const pathsFade = (a: readonly Path[], b: readonly Path[]) => preparePaths(a, b).fades.length > 0;

const lerpPt = (p: Pt, q: Pt, e: number): Pt => ({ x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e });
const ZERO: Pt = { x: 0, y: 0 };
const lerpHandle = (h: Pt | null, k: Pt | null, e: number) => (h || k ? lerpPt(h ?? ZERO, k ?? ZERO, e) : null);

function mixNode(a: PathNode, b: PathNode, e: number): PathNode {
  return { p: lerpPt(a.p, b.p, e), in: lerpHandle(a.in, b.in, e), out: lerpHandle(a.out, b.out, e), kind: a.kind };
}

/** A pair of paths at e (its subpaths point for point, its paints mixed). */
function mixPair({ a, b }: Pair, e: number): Path {
  return {
    id: a.id,
    subpaths: a.subpaths.map((s, i) => ({
      closed: s.closed,
      nodes: s.nodes.map((n, j) => mixNode(n, b.subpaths[i].nodes[j], e)),
    })),
    fill: mixPaint(a.fill, b.fill, e),
    stroke: mixStroke(a.stroke, b.stroke, e),
    rule: e >= 0.5 ? b.rule : a.rule,
  };
}

/** A path's paints with their alpha multiplied by k. */
const faded = (p: Path, k: number): Path => ({
  ...p,
  fill: p.fill && scaleAlpha(p.fill, k),
  stroke: p.stroke && { ...p.stroke, paint: scaleAlpha(p.stroke.paint, k) },
});

/** The paths of two lists at eased progress e (strictly between two steps: a step shows its own paths). */
export function mixPaths(a: readonly Path[], b: readonly Path[], e: number): Path[] {
  const p = preparePaths(a, b);
  const k = Math.max(0, Math.min(1, e));
  const fades = p.fades.flatMap(f => [faded(f.a, 1 - k), { ...faded(f.b, k), id: `${f.b.id}'` }]);
  return [...p.pairs.map(x => mixPair(x, e)), ...fades];
}
