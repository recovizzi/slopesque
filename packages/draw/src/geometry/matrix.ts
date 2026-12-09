// Affine matrices and layer transforms. A layer's content lives in its local plane, centred on its origin; its
// transform places it: translate to (x, y), rotate around it, scale, flip — the order of Fabric's
// `calcTransformMatrix` with `originX/Y: 'center'`, so the engine and the model agree to the pixel.
import type { Layer, Pt, Subpath, Transform } from '../types.js';

/** [a, b, c, d, e, f]: x' = a·x + c·y + e, y' = b·x + d·y + f (the canvas' and Fabric's order). */
export type Matrix = readonly [number, number, number, number, number, number];

export const IDENTITY_MATRIX: Matrix = [1, 0, 0, 1, 0, 0];

/** A transform at (x, y): no rotation, scale 1, no flip, the ratio free. */
export const transformAt = (x: number, y: number): Transform => ({
  x,
  y,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  flipX: false,
  flipY: false,
  lockRatio: false,
});

/** m·n: n applied first, then m. */
export function multiplyMatrix(m: Matrix, n: Matrix): Matrix {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

/** The inverse (the identity for a degenerate matrix, which a valid transform never gives). */
export function invertMatrix(m: Matrix): Matrix {
  const det = m[0] * m[3] - m[1] * m[2];
  if (!det) return IDENTITY_MATRIX;
  const [a, b, c, d, e, f] = m;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export const applyMatrix = (m: Matrix, p: Pt): Pt => ({
  x: m[0] * p.x + m[2] * p.y + m[4],
  y: m[1] * p.x + m[3] * p.y + m[5],
});
/** A vector (a handle, a delta): the matrix without its translation. */
export const applyLinear = (m: Matrix, p: Pt): Pt => ({ x: m[0] * p.x + m[2] * p.y, y: m[1] * p.x + m[3] * p.y });

export const rad = (deg: number) => (deg * Math.PI) / 180;

/** Local plane → canvas. */
export function layerMatrix(t: Transform): Matrix {
  const r = rad(t.rotation);
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  const sx = t.scaleX * (t.flipX ? -1 : 1);
  const sy = t.scaleY * (t.flipY ? -1 : 1);
  return [cos * sx, sin * sx, -sin * sy, cos * sy, t.x, t.y];
}

export const toCanvas = (t: Transform, p: Pt): Pt => applyMatrix(layerMatrix(t), p);
export const toLocal = (t: Transform, p: Pt): Pt => applyMatrix(invertMatrix(layerMatrix(t)), p);

/**
 * An angle in degrees brought into [0, 360), exactly as computed. Not `mod360` (anim/rotation.ts), which snaps a hair
 * below 360 to 0 for the travel of an evolution: a pose read off a matrix keeps its angle to the last bit.
 */
export const normaliseAngle = (deg: number) => ((deg % 360) + 360) % 360;

/** How much the layer scales lengths (the mean of its two axes): a brush size on the canvas is size / scale inside. */
export const layerScale = (l: Layer) => Math.sqrt(l.t.scaleX * l.t.scaleY);

/** Canvas points (x, y pairs) into the layer's local plane; non-finite pairs left out. */
export function localPoints(l: Layer, pts: readonly number[]): number[] {
  const inv = invertMatrix(layerMatrix(l.t));
  const out: number[] = [];
  for (let i = 0; i + 1 < pts.length; i += 2) {
    if (!Number.isFinite(pts[i]) || !Number.isFinite(pts[i + 1])) continue;
    const p = applyMatrix(inv, { x: pts[i], y: pts[i + 1] });
    out.push(p.x, p.y);
  }
  return out;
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
