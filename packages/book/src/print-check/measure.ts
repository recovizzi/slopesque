// What the print check measures on a page's drawing (spec F-097): a layer's box on the canvas (a plain text by the
// estimate, without its font), the resolution an image is printed at — `asset.w / (width shown in mm / 25.4)`, the
// layer's scale and every composition's around it counted, its crop and its turn changing nothing (a crop shows a part
// at the same scale) — and the thinnest stroke a layer draws, in points.
import {
  compMatrix,
  estimateText,
  layerBounds,
  layerMatrix,
  multiplyMatrix,
  type DrawDocument,
  type DrawRect,
  type Layer,
  type Matrix,
} from '../draw-seam.js';

/** The dots of a 300 dpi print per inch, and the drawing's pixels per point (1 pt = 1/72 in). */
export const PRINT_DPI = 300;
export const PX_PER_PT = PRINT_DPI / 72;

/** A top-level layer's box on the canvas (null: nothing drawn). */
export const boxOf = (doc: DrawDocument, layer: Layer): DrawRect | null => layerBounds(layer, estimateText, doc.canvas);

/** How much a length of the local plane grows along each of its axes on the canvas. */
const axisScales = (m: Matrix) => ({ x: Math.hypot(m[0], m[1]), y: Math.hypot(m[2], m[3]) });

/** Every leaf under a top-level layer (itself when it is no composition), with its matrix to the canvas. */
export function leavesOf(doc: DrawDocument, layer: Layer): { leaf: Layer; m: Matrix }[] {
  const walk = (l: Layer, parent: Matrix | null): { leaf: Layer; m: Matrix }[] => {
    if (l.hidden) return [];
    if (l.kind !== 'comp') {
      const own = layerMatrix(l.t);
      return [{ leaf: l, m: parent ? multiplyMatrix(parent, own) : own }];
    }
    const own = compMatrix(l, doc.canvas);
    const m = parent ? multiplyMatrix(parent, own) : own;
    return l.layers.flatMap(c => walk(c, m));
  };
  return walk(layer, null);
}

/** The lowest resolution an image under this layer is printed at (dpi); null: no image with its picture's record. */
export function imageDpi(doc: DrawDocument, layer: Layer): number | null {
  let low: number | null = null;
  for (const { leaf, m } of leavesOf(doc, layer)) {
    if (leaf.kind !== 'image') continue;
    const asset = doc.assets[leaf.asset];
    if (!asset) continue;
    const s = axisScales(m);
    const dpi = Math.min(((asset.w / leaf.w) * PRINT_DPI) / s.x, ((asset.h / leaf.h) * PRINT_DPI) / s.y);
    low = low === null ? dpi : Math.min(low, dpi);
  }
  return low;
}

/** The stroke widths a leaf draws, in its local plane (a stroke of no width or no colour draws nothing). */
function strokeWidths(l: Layer): number[] {
  const seen = (s: { paint: string; width: number } | null) =>
    s && s.width > 0 && !s.paint.endsWith('00') ? [s.width] : [];
  switch (l.kind) {
    case 'shape':
    case 'text':
      return seen(l.stroke);
    case 'vector':
      return l.items.flatMap(p => seen(p.stroke));
    case 'ink':
      return l.strokes.filter(s => !s.colour.endsWith('00')).map(s => s.size);
    default:
      return [];
  }
}

/** The thinnest stroke under this layer, in points on the print; null: none. */
export function thinnestStrokePt(doc: DrawDocument, layer: Layer): number | null {
  let thin: number | null = null;
  for (const { leaf, m } of leavesOf(doc, layer)) {
    const s = axisScales(m);
    for (const w of strokeWidths(leaf)) {
      const pt = (w * Math.min(s.x, s.y)) / PX_PER_PT;
      thin = thin === null ? pt : Math.min(thin, pt);
    }
  }
  return thin;
}
