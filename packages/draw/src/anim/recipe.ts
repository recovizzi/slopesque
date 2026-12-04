// What a frame shows, as data (animation.md § 4, « Rendu d'une image »): from the bottom up, the layers visible on it,
// an animated layer being its cell — the base (a source picture, a flattened one, or nothing), then its stamps in
// their order, each laid by its mode (`over`: source-over, `under`: destination-over, `erase`: destination-out) on
// the cell's own picture (w × h, the layer's local plane), which is then drawn as the layer (its transform, opacity,
// mask, effects). The web renders exactly this, for the editor, the playback, the thumbnails and the exports.
import type { Cell, DrawDocument, Frame, FramesLayer, Id, Layer, StampMode } from '../types.js';
import { frameIndex, visibleAt } from './timeline.js';

export interface StampStep {
  id: Id;
  /** In the animated layer's local plane. */
  element: Layer;
  mode: StampMode;
}

/** A cell to draw: the layer it belongs to, its base, its stamps in order (hidden elements left out). */
export interface CellRecipe {
  layer: FramesLayer;
  base: Cell['base'];
  stamps: StampStep[];
}

export type RecipeStep = { kind: 'layer'; layer: Layer } | ({ kind: 'cell' } & CellRecipe);

export interface FrameRecipe {
  frame: Frame;
  index: number;
  /** From the bottom to the top. */
  steps: RecipeStep[];
}

/** A cell of an animated layer as it is drawn (also what a flattening or `toStill` renders). */
export function cellRecipe(doc: DrawDocument, layer: FramesLayer, cell: Cell): CellRecipe {
  const stamps = cell.stamps.flatMap(id => {
    const s = doc.stamps[id];
    return s && !s.element.hidden ? [{ id, element: s.element, mode: s.mode }] : [];
  });
  return { layer, base: cell.base, stamps };
}

/** The recipe of frame `id` (null: a still document or an unknown frame): the layers visible on it, an animated
 *  layer by its cell (one without a cell on that frame shows nothing and is left out). */
export function frameRecipe(doc: DrawDocument, id: Id): FrameRecipe | null {
  const index = frameIndex(doc, id);
  if (index < 0) return null;
  const steps = doc.layers.flatMap((l): RecipeStep[] => {
    if (!visibleAt(doc, l, index)) return [];
    if (l.kind !== 'frames') return [{ kind: 'layer', layer: l }];
    const cell = l.cells[id];
    return cell ? [{ kind: 'cell', ...cellRecipe(doc, l, cell) }] : [];
  });
  return { frame: doc.timeline!.frames[index], index, steps };
}
