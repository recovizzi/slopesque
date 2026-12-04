// The boxes of layers: in their local plane, on the canvas (the axis-aligned box of the transformed layer — exact for
// paths and shapes, whose transformed curves are measured, the rotated box for the others), the four corners of the
// rotated box (the selection's outline), and the content's box (what « Libre » grows to and crops to at export).
// A text's size needs its font: the editor passes a measure; without one, an estimate.
import type { DrawDocument, Layer, Pt, Rect, TextLayer } from '../types.js';
import { pathBounds } from './bezier.js';
import { applyMatrix, IDENTITY_MATRIX, layerMatrix, type Matrix } from './matrix.js';
import { shapePath } from './shape-path.js';

/** A text's box (local plane, centred): measured with its font by the editor. */
export type TextMeasure = (layer: TextLayer) => { w: number; h: number };

/** Without fonts: an average glyph of 0.55 em, `lineHeight` per line. */
export const estimateText: TextMeasure = l => {
  const lines = l.text.split('\n');
  const longest = Math.max(1, ...lines.map(s => s.length));
  return { w: l.boxWidth ?? longest * l.size * 0.55, h: lines.length * l.size * l.lineHeight };
};

const centred = (w: number, h: number): Rect => ({ x: -w / 2, y: -h / 2, w, h });
const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });

/** The smallest box holding both (or either). */
export function unionRects(rects: readonly (Rect | null)[]): Rect | null {
  let out: Rect | null = null;
  for (const r of rects) {
    if (!r) continue;
    if (!out) out = r;
    else {
      const x = Math.min(out.x, r.x);
      const y = Math.min(out.y, r.y);
      out = { x, y, w: Math.max(out.x + out.w, r.x + r.w) - x, h: Math.max(out.y + out.h, r.y + r.h) - y };
    }
  }
  return out;
}

/** The box of points, `pad` around. */
function pointsBox(pts: readonly number[], pad: number, m: Matrix): Rect | null {
  let r: Rect | null = null;
  for (let i = 0; i + 1 < pts.length; i += 2) {
    const p = applyMatrix(m, { x: pts[i], y: pts[i + 1] });
    r = unionRects([r, { x: p.x - pad, y: p.y - pad, w: 2 * pad, h: 2 * pad }]);
  }
  return r;
}

/** How much a length of the local plane grows on the canvas, at most (for stroke widths). */
const maxScale = (m: Matrix) => Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]));

/** The layer's box through a matrix (its stroke widths included), exact for paths; null when it is empty. */
function boundsThrough(layer: Layer, m: Matrix, measure: TextMeasure): Rect | null {
  const box = (w: number, h: number) => rotatedBox(centred(w, h), m);
  switch (layer.kind) {
    case 'vector':
      return unionRects(
        layer.items.map(p => {
          const r = pathBounds(p, m);
          return r && grow(r, ((p.stroke?.width ?? 0) / 2) * maxScale(m));
        }),
      );
    case 'shape': {
      const r = pathBounds(shapePath(layer, ''), m);
      return r && grow(r, ((layer.stroke?.width ?? 0) / 2) * maxScale(m));
    }
    case 'text': {
      const { w, h } = measure(layer);
      return box(w, h);
    }
    case 'ink':
      return unionRects(layer.strokes.map(s => pointsBox(s.pts, (s.size / 2) * maxScale(m), m)));
    case 'image':
      return layer.crop ? box(layer.crop.w, layer.crop.h) : box(layer.w, layer.h);
    case 'frames':
    case 'zone':
      return box(layer.w, layer.h);
  }
}

/** The axis-aligned box of a rectangle through a matrix. */
export function rotatedBox(r: Rect, m: Matrix): Rect {
  const pts = rectCorners(r).map(p => applyMatrix(m, p));
  const xs = pts.map(p => p.x);
  const ys = pts.map(p => p.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Top left, top right, bottom right, bottom left. */
export const rectCorners = (r: Rect): [Pt, Pt, Pt, Pt] => [
  { x: r.x, y: r.y },
  { x: r.x + r.w, y: r.y },
  { x: r.x + r.w, y: r.y + r.h },
  { x: r.x, y: r.y + r.h },
];

/** The layer's box in its local plane (null: empty — a vector without nodes, an ink layer without strokes). */
export const localBounds = (layer: Layer, measure: TextMeasure = estimateText) =>
  boundsThrough(layer, IDENTITY_MATRIX, measure);

/** The layer's axis-aligned box on the canvas. */
export const layerBounds = (layer: Layer, measure: TextMeasure = estimateText) =>
  boundsThrough(layer, layerMatrix(layer.t), measure);

/** The four corners of the layer's local box on the canvas (its rotated outline), in the order of `rectCorners`. */
export function layerCorners(layer: Layer, measure: TextMeasure = estimateText): [Pt, Pt, Pt, Pt] | null {
  const r = localBounds(layer, measure);
  if (!r) return null;
  const m = layerMatrix(layer.t);
  const [a, b, c, d] = rectCorners(r);
  return [applyMatrix(m, a), applyMatrix(m, b), applyMatrix(m, c), applyMatrix(m, d)];
}

/** The box of everything shown (layers not hidden), in whole pixels outward; null when nothing is drawn. */
export function contentBounds(doc: DrawDocument, measure: TextMeasure = estimateText): Rect | null {
  const r = unionRects(doc.layers.filter(l => !l.hidden).map(l => layerBounds(l, measure)));
  if (!r) return null;
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  return { x, y, w: Math.ceil(r.x + r.w) - x, h: Math.ceil(r.y + r.h) - y };
}
