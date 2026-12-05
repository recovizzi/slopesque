// The box of what a recipe draws (add-draw-motion design.md § 8): the steps of a frame — a layer at its state, a
// cell, a composition and, inside it, its own steps through its matrix — measured on the plane of their level,
// their effects included, in integer pixels outward. What a baked mix, a frozen composition and a still mix holding a
// composition render in.
import { estimateText, localBounds, maxScale, rotatedBox, unionRects, type TextMeasure } from '../geometry/bounds.js';
import { effectPad } from '../geometry/effects.js';
import { IDENTITY_MATRIX, layerMatrix, multiplyMatrix, type Matrix } from '../geometry/matrix.js';
import type { RecipeStep } from '../anim/recipe.js';
import { compMatrix } from '../levels/tree.js';
import type { CanvasSpec, Rect } from '../types.js';

const grow = (r: Rect, d: number): Rect => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });

/** The box of one step through `m` (the plane of its level to the plane measured on), effects included. */
function stepBox(s: RecipeStep, m: Matrix, canvas: CanvasSpec, measure: TextMeasure): Rect | null {
  const pad = effectPad(s.layer) * maxScale(m);
  if (s.kind === 'comp') {
    const r = stepsBox(s.inner.steps, canvas, multiplyMatrix(m, compMatrix(s.layer, canvas)), measure);
    return r && grow(r, pad);
  }
  const local = localBounds(s.layer, measure);
  return local && grow(rotatedBox(local, multiplyMatrix(m, layerMatrix(s.layer.t))), pad);
}

/** The box of steps through `m` (default: on their level's plane); null when nothing is drawn. */
export function stepsBox(
  steps: readonly RecipeStep[],
  canvas: CanvasSpec,
  m: Matrix = IDENTITY_MATRIX,
  measure: TextMeasure = estimateText,
): Rect | null {
  return unionRects(steps.map(s => stepBox(s, m, canvas, measure)));
}

/** A box in integer pixels, outward (at least 1 × 1). */
export function pixelBox(r: Rect): Rect {
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  return { x, y, w: Math.max(1, Math.ceil(r.x + r.w) - x), h: Math.max(1, Math.ceil(r.y + r.h) - y) };
}
