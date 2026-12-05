// A parametric shape as Bézier nodes, in its local plane (centred on its origin): what « Points » edits once the shape
// becomes a vector, what « Mixer » keeps, what the SVG writes. The rectangle's corners are quarter arcs (the cubic
// approximation, k = 0.5523); the ellipse four arcs; a triangle, a polygon, a star, a heart (cubic Béziers) and a speech bubble (a rounded rectangle on the upper
// 80 % of the box, its tail at the bottom left) fill their w × h box exactly; a line and an
// arrow lie on the local x axis, `w` long (an arrow's `h`: its head's width).
import { newId } from '../ids.js';
import type { Path, PathNode, Pt, ShapeLayer, Subpath } from '../types.js';

/** The handle length of a quarter arc, as a fraction of its radius. */
export const ARC_K = 0.5523;

const samePt = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 1e-9 && Math.abs(a.y - b.y) < 1e-9;
const corner = (x: number, y: number): PathNode => ({ p: { x, y }, in: null, out: null, kind: 'corner' });
const smooth = (p: Pt, hin: Pt, hout: Pt, kind: 'smooth' | 'symmetric' = 'smooth'): PathNode => ({
  p,
  in: hin,
  out: hout,
  kind,
});

function rect(w: number, h: number, radius: number): Subpath {
  const x = w / 2;
  const y = h / 2;
  const r = Math.max(0, Math.min(radius, x, y));
  if (r === 0) return { nodes: [corner(-x, -y), corner(x, -y), corner(x, y), corner(-x, y)], closed: true };
  const k = r * ARC_K;
  // clockwise, each corner an arc from a point on the side before it to a point on the side after it
  const arcs: [Pt, Pt, Pt, Pt][] = [
    [
      { x: -x, y: -y + r },
      { x: 0, y: -k },
      { x: -x + r, y: -y },
      { x: -k, y: 0 },
    ],
    [
      { x: x - r, y: -y },
      { x: k, y: 0 },
      { x, y: -y + r },
      { x: 0, y: -k },
    ],
    [
      { x, y: y - r },
      { x: 0, y: k },
      { x: x - r, y },
      { x: k, y: 0 },
    ],
    [
      { x: -x + r, y },
      { x: -k, y: 0 },
      { x: -x, y: y - r },
      { x: 0, y: k },
    ],
  ];
  const nodes: PathNode[] = [];
  for (const [a, out, b, hin] of arcs) {
    const prev = nodes.at(-1);
    // a side of zero length (r = w/2 or h/2): the two arcs meet in one smooth node
    if (prev && samePt(prev.p, a)) nodes[nodes.length - 1] = smooth(a, prev.in ?? out, out);
    else nodes.push({ p: a, in: null, out, kind: 'corner' });
    nodes.push({ p: b, in: hin, out: null, kind: 'corner' });
  }
  const last = nodes[nodes.length - 1];
  if (samePt(last.p, nodes[0].p)) {
    nodes.pop();
    nodes[0] = smooth(nodes[0].p, last.in ?? { x: 0, y: 0 }, nodes[0].out ?? { x: 0, y: 0 });
  }
  return { nodes, closed: true };
}

function ellipse(w: number, h: number): Subpath {
  const rx = w / 2;
  const ry = h / 2;
  const kx = rx * ARC_K;
  const ky = ry * ARC_K;
  return {
    nodes: [
      smooth({ x: 0, y: -ry }, { x: -kx, y: 0 }, { x: kx, y: 0 }, 'symmetric'),
      smooth({ x: rx, y: 0 }, { x: 0, y: -ky }, { x: 0, y: ky }, 'symmetric'),
      smooth({ x: 0, y: ry }, { x: kx, y: 0 }, { x: -kx, y: 0 }, 'symmetric'),
      smooth({ x: -rx, y: 0 }, { x: 0, y: ky }, { x: 0, y: -ky }, 'symmetric'),
    ],
    closed: true,
  };
}

/** The triangle: apex at the top centre, base along the bottom, filling the box. */
const triangle = (w: number, h: number): Subpath => ({
  nodes: [corner(0, -h / 2), corner(w / 2, h / 2), corner(-w / 2, h / 2)],
  closed: true,
});

/** A heart's left half in the unit box (y down): the tip, the left side, the lobe's top, the dip: [point, in, out]. */
const HEART: readonly [Pt, Pt | null, Pt | null][] = [
  [{ x: 0, y: 0.5 }, null, { x: -0.3, y: 0.3 }],
  [
    { x: -0.5, y: -0.17 },
    { x: -0.5, y: 0.08 },
    { x: -0.5, y: -0.4 },
  ],
  [
    { x: -0.25, y: -0.5 },
    { x: -0.42, y: -0.5 },
    { x: -0.1, y: -0.5 },
  ],
  [{ x: 0, y: -0.28 }, { x: -0.04, y: -0.38 }, null],
];

/** A classic symmetric heart, tip down, its dip and its tip corners, the lobes' sides smooth. */
function heart(w: number, h: number): Subpath {
  const at = (p: Pt): Pt => ({ x: p.x * w, y: p.y * h });
  const rel = (p: Pt, hp: Pt | null) => (hp ? { x: (hp.x - p.x) * w, y: (hp.y - p.y) * h } : null);
  const left = HEART.map(([p, i, o]): PathNode => {
    const kind = i && o ? 'smooth' : 'corner';
    return { p: at(p), in: rel(p, i), out: rel(p, o), kind };
  });
  const flip = (n: PathNode): PathNode => ({
    ...n,
    p: { x: -n.p.x, y: n.p.y },
    in: n.out && { x: -n.out.x, y: n.out.y },
    out: n.in && { x: -n.in.x, y: n.in.y },
  });
  // the tip takes its incoming handle from the right side, the dip its outgoing one
  const [tip, ...rest] = left;
  const dip = rest[rest.length - 1];
  const sides = rest.slice(0, -1);
  const right = sides.map(flip).reverse();
  return {
    nodes: [{ ...tip, in: flip(tip).out }, ...sides, { ...dip, out: flip(dip).in }, ...right],
    closed: true,
  };
}

/** A comic speech bubble: a rounded rectangle on the box's upper 80 %, a tail down to the bottom-left corner area. */
function bubble(w: number, h: number, radius: number): Subpath {
  const bh = h * 0.8;
  const dy = -h / 2 + bh / 2;
  const body = rect(w, bh, Math.min(radius, w * 0.35));
  const nodes = body.nodes.map(n => ({ ...n, p: { x: n.p.x, y: n.p.y + dy } }));
  const yb = -h / 2 + bh;
  const onBottom = (p: Pt) => Math.abs(p.y - yb) < 1e-9;
  // the bottom edge runs right to left: the tail goes between its two ends
  const at = nodes.findIndex(
    (n, i) => onBottom(n.p) && onBottom(nodes[(i + 1) % nodes.length].p) && n.p.x > nodes[(i + 1) % nodes.length].p.x,
  );
  const xs = nodes.filter(n => onBottom(n.p)).map(n => n.p.x);
  const bl = Math.min(...xs) + 0.1 * w;
  const br = Math.min(bl + 0.2 * w, Math.max(...xs));
  nodes.splice(at + 1, 0, corner(br, yb), corner(bl - 0.04 * w, h / 2), corner(bl, yb));
  return { nodes, closed: true };
}

/** A regular polygon's corners (or a star's, alternating with its inner ones), the first at the top, unit radius. */
export function polygonPoints(sides: number, inner: number | null): Pt[] {
  const n = inner === null ? sides : sides * 2;
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / n;
    const r = inner !== null && i % 2 ? inner : 1;
    return { x: Math.cos(a) * r, y: Math.sin(a) * r };
  });
}

/** Points stretched to fill the w × h box centred on the origin. */
function fill(points: Pt[], w: number, h: number): Pt[] {
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  return points.map(p => ({
    x: x1 > x0 ? ((p.x - x0) / (x1 - x0) - 0.5) * w : 0,
    y: y1 > y0 ? ((p.y - y0) / (y1 - y0) - 0.5) * h : 0,
  }));
}

/** An arrow's head: its length along the shaft, at most a third of it. */
export const arrowHeadLength = (w: number, h: number) => Math.min(w / 3, h * 0.8);

function arrow(w: number, h: number): Subpath[] {
  const x = w / 2;
  const k = arrowHeadLength(w, h);
  return [
    { nodes: [corner(-x, 0), corner(x, 0)], closed: false },
    { nodes: [corner(x - k, -h / 2), corner(x, 0), corner(x - k, h / 2)], closed: false },
  ];
}

/** The shape's subpaths, local plane. */
export function shapeSubpaths(l: Pick<ShapeLayer, 'shape' | 'w' | 'h' | 'corner' | 'sides' | 'inner'>): Subpath[] {
  switch (l.shape) {
    case 'rect':
      return [rect(l.w, l.h, l.corner)];
    case 'ellipse':
      return [ellipse(l.w, l.h)];
    case 'triangle':
      return [triangle(l.w, l.h)];
    case 'heart':
      return [heart(l.w, l.h)];
    case 'bubble':
      return [bubble(l.w, l.h, l.corner)];
    case 'polygon':
    case 'star': {
      const pts = fill(polygonPoints(l.sides, l.shape === 'star' ? l.inner : null), l.w, l.h);
      return [{ nodes: pts.map(p => corner(p.x, p.y)), closed: true }];
    }
    case 'line':
      return [{ nodes: [corner(-l.w / 2, 0), corner(l.w / 2, 0)], closed: false }];
    case 'arrow':
      return arrow(l.w, l.h);
  }
}

/** The shape as one path with its paints (a new path id unless one is given). */
export const shapePath = (l: ShapeLayer, id: string = newId()): Path => ({
  id,
  subpaths: shapeSubpaths(l),
  fill: l.fill,
  stroke: l.stroke,
  rule: 'nonzero',
});
