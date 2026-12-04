// The eraser (spec « Gomme en masque »): nothing is lost, a stroke `erase` (or `restore`, which paints back what was
// erased) is added to the mask of the layer — any kind —, in its local plane: the canvas points through the inverse
// layer matrix, the size divided by the layer's scale, so the mask stays right when the layer moves, turns or grows.
// « Restaurer » everything empties the mask. A locked layer does not change. Its outline: `maskOutline`
// (geometry/outline.ts). Pixelising or mixing into a picture bakes it (mix/).
import type { DrawDocument, Id, MaskStroke } from '../types.js';
import { layerScale, localPoints } from './ink.js';
import { updateLayer } from './common.js';

/** An eraser stroke as the tool gives it: points in canvas pixels, its size on the canvas, hardness 0–1. */
export interface NewMaskStroke {
  op: MaskStroke['op'];
  pts: readonly number[];
  size: number;
  hardness: number;
}

/** An eraser stroke added to the layer's mask (a stroke without a finite point: no change). */
export function addMaskStroke(doc: DrawDocument, id: Id, s: NewMaskStroke): DrawDocument {
  return updateLayer(doc, id, l => {
    if (l.locked) return l;
    const pts = localPoints(l, s.pts);
    if (!pts.length) return l;
    const size = Number.isFinite(s.size) ? Math.max(1e-3, s.size / layerScale(l)) : 1;
    const hardness = Number.isFinite(s.hardness) ? Math.max(0, Math.min(1, s.hardness)) : 1;
    return { ...l, mask: [...l.mask, { op: s.op, pts, size, hardness }] };
  });
}

/** « Restaurer » everything: the mask emptied. */
export const clearMask = (doc: DrawDocument, id: Id) =>
  updateLayer(doc, id, l => (l.locked || !l.mask.length ? l : { ...l, mask: [] }));

/** The layer is erased somewhere (its detail says « gommé »): some `erase` stroke in its mask. */
export const isMasked = (l: { mask: readonly MaskStroke[] }) => l.mask.some(m => m.op === 'erase');
