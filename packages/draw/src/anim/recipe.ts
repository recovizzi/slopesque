// What a frame shows, as data (add-draw-app animation.md § 4, « Rendu d'une image »; add-draw-motion design.md § 4):
// from the bottom up, the layers of a level visible on it, each at its state on that frame (`layerAt`: an evolving
// layer computed), an animated layer being its cell — the base (a source picture, a flattened one, or nothing), then
// its stamps in their order, each laid by its mode (`over`: source-over, `under`: destination-over, `erase`:
// destination-out) on the cell's own picture (w × h, the layer's local plane), which is then drawn as the layer (its
// transform, opacity, mask, effects) —, and a composition being ITS recipe at the frame of its own timeline it shows
// then (`compFrameAt`), drawn as the layer (recursive). The web renders exactly this, for the editor, the playback,
// the thumbnails and the exports. Memoised by (level, frame): the same document gives the same recipe objects, and a
// composition showing the same inner frame on two of its parent's frames gives the same inner recipe.
import type { TextMeasure } from '../geometry/bounds.js';
import { compView } from '../levels/lens.js';
import type { Cell, CompLayer, DrawDocument, Frame, FramesLayer, Id, Layer, StampMode } from '../types.js';
import { compFrameAt } from './comp-time.js';
import { drawnAt, layerAt } from './motion.js';
import { frameIndex, visibleAt } from './timeline.js';

export interface StampStep {
  id: Id;
  /** In the animated layer's local plane. */
  element: Layer;
  mode: StampMode;
}

/** A cell to draw: the layer it belongs to (at its state on that frame), its base, its stamps in order (hidden
 *  elements left out). */
export interface CellRecipe {
  layer: FramesLayer;
  base: Cell['base'];
  stamps: StampStep[];
}

/** « Machine à écrire »: only the first `graphemes` graphemes of the text are painted (the others transparent, the
 *  layout the whole text's). */
export interface Reveal {
  graphemes: number;
}

export type RecipeStep =
  /** A layer at its state on that frame (a text in « Fondu »: two steps). */
  | { kind: 'layer'; layer: Layer; reveal: Reveal | null }
  /** An animated layer's cell, its layer at its state. */
  | ({ kind: 'cell' } & CellRecipe)
  /** A composition at its state, and its recipe at the frame of its own timeline it shows (recursive). */
  | { kind: 'comp'; layer: CompLayer; inner: FrameRecipe };

export interface FrameRecipe {
  /** The level's frame (null: a still level). */
  frame: Frame | null;
  /** Its index in the level's timeline (0 in a still level). */
  index: number;
  /** From the bottom to the top. */
  steps: RecipeStep[];
}

export interface RecipeOptions {
  /** A text's box, measured with its font (an evolving text's anchor); default: an estimate. */
  measure?: TextMeasure;
}

/** A cell of an animated layer as it is drawn (also what a flattening or `toStill` renders). */
export function cellRecipe(doc: DrawDocument, layer: FramesLayer, cell: Cell): CellRecipe {
  const stamps = cell.stamps.flatMap(id => {
    const s = doc.stamps[id];
    return s && !s.element.hidden ? [{ id, element: s.element, mode: s.mode }] : [];
  });
  return { layer, base: cell.base, stamps };
}

const recipes = new WeakMap<DrawDocument, Map<number, FrameRecipe>>();

/** The steps of one layer on a frame (`index` null: a still level). */
function layerSteps(view: DrawDocument, l: Layer, index: number | null, o: RecipeOptions): RecipeStep[] {
  if (index !== null && !visibleAt(view, l, index)) return [];
  if (index === null && l.hidden) return [];
  const at = layerAt(view, l, index, o);
  if (l.kind === 'frames') {
    const frame = index === null ? undefined : view.timeline?.frames[index];
    const cell = frame && l.cells[frame.id];
    return cell && at.kind === 'frames' ? [{ kind: 'cell', ...cellRecipe(view, at, cell) }] : [];
  }
  if (l.kind === 'comp') {
    const inner = levelRecipe(compView(view, l), compFrameAt(view, l, index), o);
    return at.kind === 'comp' ? [{ kind: 'comp', layer: at, inner }] : [];
  }
  return drawnAt(view, l, index, o).map(d => ({ kind: 'layer', layer: d.layer, reveal: d.reveal }));
}

/** The recipe of a level (`view`: the project, or a composition seen as a document, levels/lens.ts) at its frame
 *  `index` (null, or a still level: its still picture, its compositions at their first frame); memoised. An index
 *  past the timeline is brought into it. */
export function levelRecipe(view: DrawDocument, index: number | null, o: RecipeOptions = {}): FrameRecipe {
  const frames = view.timeline?.frames;
  const i = frames && index !== null ? Math.max(0, Math.min(frames.length - 1, Math.trunc(index))) : null;
  let byIndex = recipes.get(view);
  if (!byIndex) recipes.set(view, (byIndex = new Map()));
  const key = i ?? -1;
  let r = byIndex.get(key);
  if (!r) {
    const steps = view.layers.flatMap(l => layerSteps(view, l, i, o));
    byIndex.set(key, (r = { frame: i === null ? null : frames![i], index: i ?? 0, steps }));
  }
  return r;
}

/** The recipe of the project's frame `id` (null: a still document or an unknown frame). */
export function frameRecipe(doc: DrawDocument, id: Id, o: RecipeOptions = {}): FrameRecipe | null {
  const index = frameIndex(doc, id);
  return index < 0 ? null : levelRecipe(doc, index, o);
}

/** The recipe of a still project (its compositions at their first frame): the same path as an animated one's. */
export const stillRecipe = (doc: DrawDocument, o: RecipeOptions = {}): FrameRecipe => levelRecipe(doc, null, o);
