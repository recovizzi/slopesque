// Where a text stays when its box grows: it reads from its top, and its left edge, centre or right edge.
import type { TextLayer, Transform } from '../types.js';
import { applyLinear, layerMatrix } from './matrix.js';

/** Where the text stays when its box goes from `before` to `after`: the layer's new transform. */
export function anchoredTransform(
  l: TextLayer,
  before: { w: number; h: number },
  after: { w: number; h: number },
): Transform {
  const dw = after.w - before.w;
  const local = { x: l.align === 'left' ? dw / 2 : l.align === 'right' ? -dw / 2 : 0, y: (after.h - before.h) / 2 };
  const d = applyLinear(layerMatrix(l.t), local);
  return { ...l.t, x: l.t.x + d.x, y: l.t.y + d.y };
}
