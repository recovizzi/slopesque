// Reading an SVG's basic shapes and transforms (openspec add-draw-app, « Importer, coller, déposer »): a rect (its
// rounded corners), a circle or an ellipse, a polyline or a polygon as our subpaths; a transform list as a matrix, and
// subpaths carried through one (their handles by its linear part).
import { ARC_K } from '../geometry/shape-path.js';
import { applyLinear, applyMatrix, IDENTITY_MATRIX, multiplyMatrix, rad, type Matrix } from '../geometry/matrix.js';
import type { PathNode, Pt, Subpath } from '../types.js';
import { node, numberList } from './read-path.js';

const corner = (x: number, y: number): PathNode => node({ x, y });
const curve = (p: Pt, i: Pt | null, o: Pt | null): PathNode => ({
  p,
  in: i,
  out: o,
  kind: i && o ? 'smooth' : 'corner',
});

/** An ellipse centred on (cx, cy): four smooth nodes. */
export function ellipseSubpath(cx: number, cy: number, rx: number, ry: number): Subpath {
  const kx = rx * ARC_K,
    ky = ry * ARC_K;
  return {
    closed: true,
    nodes: [
      curve({ x: cx + rx, y: cy }, { x: 0, y: -ky }, { x: 0, y: ky }),
      curve({ x: cx, y: cy + ry }, { x: kx, y: 0 }, { x: -kx, y: 0 }),
      curve({ x: cx - rx, y: cy }, { x: 0, y: ky }, { x: 0, y: -ky }),
      curve({ x: cx, y: cy - ry }, { x: -kx, y: 0 }, { x: kx, y: 0 }),
    ],
  };
}

/** A rectangle, its corners rounded by (rx, ry) (SVG's rules: one given is both; each at most half the side). */
export function rectSubpath(x: number, y: number, w: number, h: number, rx: number | null, ry: number | null): Subpath {
  const a = Math.min(w / 2, Math.max(0, rx ?? ry ?? 0)),
    b = Math.min(h / 2, Math.max(0, ry ?? rx ?? 0));
  if (!a || !b)
    return { closed: true, nodes: [corner(x, y), corner(x + w, y), corner(x + w, y + h), corner(x, y + h)] };
  const ka = a * ARC_K,
    kb = b * ARC_K;
  const n = (px: number, py: number, i: Pt | null, o: Pt | null): PathNode => ({
    p: { x: px, y: py },
    in: i,
    out: o,
    kind: 'corner',
  });
  return {
    closed: true,
    nodes: [
      n(x + a, y, { x: -ka, y: 0 }, null),
      n(x + w - a, y, null, { x: ka, y: 0 }),
      n(x + w, y + b, { x: 0, y: -kb }, null),
      n(x + w, y + h - b, null, { x: 0, y: kb }),
      n(x + w - a, y + h, { x: ka, y: 0 }, null),
      n(x + a, y + h, null, { x: -ka, y: 0 }),
      n(x, y + h - b, { x: 0, y: kb }, null),
      n(x, y + b, null, { x: 0, y: -kb }),
    ],
  };
}

/** A polyline (open) or a polygon (closed) from its `points`; null under two points. */
export function polySubpath(points: string, closed: boolean): Subpath | null {
  const v = numberList(points);
  const nodes: PathNode[] = [];
  for (let i = 0; i + 1 < v.length; i += 2) nodes.push(corner(v[i]!, v[i + 1]!));
  return nodes.length > 1 ? { nodes, closed } : null;
}

/** A transform list (`translate(10 20) rotate(45)`): its matrix, the functions applied right to left; null when it
 *  cannot be read (the SVG rule: the element then has no transform). */
export function parseTransform(s: string): Matrix | null {
  let m: Matrix = IDENTITY_MATRIX;
  const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/gy;
  const text = s.trim();
  let at = 0;
  for (;;) {
    while (at < text.length && /[\s,]/.test(text[at]!)) at++;
    if (at >= text.length) return m;
    re.lastIndex = at;
    const f = re.exec(text);
    if (!f) return null;
    at = re.lastIndex;
    const v = numberList(f[2]!);
    let n: Matrix;
    if (f[1] === 'matrix' && v.length === 6) n = [v[0]!, v[1]!, v[2]!, v[3]!, v[4]!, v[5]!];
    else if (f[1] === 'translate' && v.length >= 1) n = [1, 0, 0, 1, v[0]!, v[1] ?? 0];
    else if (f[1] === 'scale' && v.length >= 1) n = [v[0]!, 0, 0, v[1] ?? v[0]!, 0, 0];
    else if (f[1] === 'rotate' && v.length >= 1) {
      const r = rad(v[0]!),
        cos = Math.cos(r),
        sin = Math.sin(r);
      const [cx, cy] = [v[1] ?? 0, v[2] ?? 0];
      n = [cos, sin, -sin, cos, cx - cos * cx + sin * cy, cy - sin * cx - cos * cy];
    } else if (f[1] === 'skewX' && v.length === 1) n = [1, 0, Math.tan(rad(v[0]!)), 1, 0, 0];
    else if (f[1] === 'skewY' && v.length === 1) n = [1, Math.tan(rad(v[0]!)), 0, 1, 0, 0];
    else return null;
    m = multiplyMatrix(m, n);
  }
}

/** Subpaths through a matrix: points by it, handles by its linear part. */
export const transformSubpaths = (subs: readonly Subpath[], m: Matrix): Subpath[] =>
  subs.map(s => ({
    closed: s.closed,
    nodes: s.nodes.map(n => ({
      ...n,
      p: applyMatrix(m, n.p),
      in: n.in && applyLinear(m, n.in),
      out: n.out && applyLinear(m, n.out),
    })),
  }));

/** How much a matrix scales a length (a stroke's width): the square root of its determinant. */
export const matrixScale = (m: Matrix) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));
