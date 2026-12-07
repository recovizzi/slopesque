// How a mask is painted: its steps, from the eraser's strokes (the stroke's own outline: `maskOutline`, outline.ts).
import type { MaskStroke } from '../types.js';
import { maskFeather } from './outline.js';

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
