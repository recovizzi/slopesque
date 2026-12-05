// The eraser (spec « Gomme en masque »): nothing is lost, a stroke `erase` (or `restore`, which paints back what was
// erased) is added to the mask of the layer — any kind —, in its local plane: the canvas points through the inverse
// layer matrix, the size divided by the layer's scale, so the mask stays right when the layer moves, turns or grows.
// « Restaurer » everything empties the mask. A locked layer does not change. Its outline: `maskOutline`
// (geometry/outline.ts). Pixelising or mixing into a picture bakes it (mix/). How it is painted: `maskSteps`.
import { maskFeather } from '../geometry/outline.js';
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

/** One step of painting a mask (opaque at first), in order: erase strokes painted out of it — the outlines of the
 *  `restore` strokes that come after them cut out first, hard, then blurred by their soft edge (`feather`) —, or a
 *  restore stroke painted back (with its own soft edge). */
export type MaskStep =
  { op: 'erase'; strokes: MaskStroke[]; feather: number; cuts: MaskStroke[] } | { op: 'restore'; stroke: MaskStroke };

/** How a mask is painted (spec « Gomme en masque »: « Restaurer » passed over a whole erased area gives it back
 *  exactly). Painting each restore stroke back over the erased one leaves a faint edge where both soft (or
 *  anti-aliased) edges cross: the mask keeps 1 − e(1 − r) there. So a restore stroke rather takes its outline out of
 *  every erase stroke before it, before that one is blurred: an erase stroke inside the restored outlines is gone
 *  entirely, its soft edge with it; one partly restored keeps its own soft edge along the cut. The restore stroke is
 *  still painted back with its own soft edge (nothing changes where nothing is erased). Consecutive erase strokes of
 *  the same soft edge make one step (one blur). */
export function maskSteps(mask: readonly MaskStroke[]): MaskStep[] {
  const steps: MaskStep[] = [];
  mask.forEach((s, i) => {
    if (s.op === 'restore') {
      steps.push({ op: 'restore', stroke: s });
      return;
    }
    const feather = maskFeather(s);
    const last = steps.at(-1);
    if (last?.op === 'erase' && last.feather === feather) last.strokes.push(s);
    else steps.push({ op: 'erase', strokes: [s], feather, cuts: mask.slice(i + 1).filter(r => r.op === 'restore') });
  });
  return steps;
}
