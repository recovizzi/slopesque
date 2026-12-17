// The boxes of layers: in their local plane, on the canvas (the axis-aligned box of the transformed layer — exact for
// paths, shapes and ink strokes, whose transformed curves are measured (a stroke's: its outline), the rotated box for
// the others), the four corners of the rotated box (the selection's outline), and the content's box (what « Libre »
// grows to and crops to at export).
// A text's size needs its font: the editor passes a measure; without one, an estimate. A composition's box is its
// shown content's, through its matrix: its plane is the canvas, centred on the canvas' centre, so measuring one needs
// the canvas' size (without it, a composition has no box).
import type { CanvasSpec, DrawDocument, Layer, Pt, Rect, TextLayer } from '../types.js';
import { pathBounds } from './bezier.js';
import { applyMatrix, IDENTITY_MATRIX, layerMatrix, multiplyMatrix, type Matrix } from './matrix.js';
import { inkStrokePath } from './outline.js';
import { shapePath } from './shape-path.js';

/** A text's box (local plane, centred): measured with its font by the editor; a text box's is its box. */
export type TextMeasure = (layer: TextLayer) => { w: number; h: number };

/** Without fonts: an average glyph of 0.55 em, `lineHeight` per line; a text box is its box. */
export const estimateText: TextMeasure = l => {
  if (l.box) return { w: l.box.w, h: l.box.h };
  const lines = l.text.split('\n');
  const longest = Math.max(1, ...lines.map(s => s.length));
  return { w: longest * l.size * 0.55, h: lines.length * l.size * l.lineHeight };
};

const centred = (w: number, h: number): Rect => ({ x: -w / 2, y: -h / 2, w, h });
export const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });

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

/** How much a length of the local plane grows on the canvas, at most (for stroke widths). */
export const maxScale = (m: Matrix) => Math.max(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]));

/** The size of the canvas a composition's content is measured on (its plane's origin is the canvas' centre). */
export type CanvasSize = Pick<CanvasSpec, 'width' | 'height'>;

/** From a composition's plane (canvas pixels) to its local plane: the canvas' centre at the origin. */
export const compCentring = (canvas: CanvasSize): Matrix => [1, 0, 0, 1, -canvas.width / 2, -canvas.height / 2];

/** The layer's box through a matrix (its stroke widths included), exact for paths; null when it is empty. */
function boundsThrough(layer: Layer, m: Matrix, measure: TextMeasure, canvas?: CanvasSize): Rect | null {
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
      return unionRects(layer.strokes.map(s => pathBounds(inkStrokePath(s), m)));
    case 'image':
      return layer.crop ? box(layer.crop.w, layer.crop.h) : box(layer.w, layer.h);
    case 'frames':
    case 'zone':
    case 'rich':
      return box(layer.w, layer.h);
    case 'comp': {
      if (!canvas) return null;
      const inner = multiplyMatrix(m, compCentring(canvas));
      return unionRects(
        layer.layers
          .filter(l => !l.hidden)
          .map(l => boundsThrough(l, multiplyMatrix(inner, layerMatrix(l.t)), measure, canvas)),
      );
    }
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

/** The layer's box in its local plane (null: empty — a vector without nodes, an ink layer without strokes, a
 *  composition without the canvas or without content shown). */
export const localBounds = (layer: Layer, measure: TextMeasure = estimateText, canvas?: CanvasSize) =>
  boundsThrough(layer, IDENTITY_MATRIX, measure, canvas);

/** The layer's axis-aligned box on its level's plane (the canvas). */
export const layerBounds = (layer: Layer, measure: TextMeasure = estimateText, canvas?: CanvasSize) =>
  boundsThrough(layer, layerMatrix(layer.t), measure, canvas);

/** The four corners of the layer's local box on the canvas (its rotated outline), in the order of `rectCorners`. */
export function layerCorners(
  layer: Layer,
  measure: TextMeasure = estimateText,
  canvas?: CanvasSize,
): [Pt, Pt, Pt, Pt] | null {
  const r = localBounds(layer, measure, canvas);
  if (!r) return null;
  const m = layerMatrix(layer.t);
  const [a, b, c, d] = rectCorners(r);
  return [applyMatrix(m, a), applyMatrix(m, b), applyMatrix(m, c), applyMatrix(m, d)];
}

/** The box of everything shown (layers not hidden, compositions by their content), in whole pixels outward; null
 *  when nothing is drawn. */
export function contentBounds(doc: DrawDocument, measure: TextMeasure = estimateText): Rect | null {
  const r = unionRects(doc.layers.filter(l => !l.hidden).map(l => layerBounds(l, measure, doc.canvas)));
  if (!r) return null;
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  return { x, y, w: Math.ceil(r.x + r.w) - x, h: Math.ceil(r.y + r.h) - y };
}
