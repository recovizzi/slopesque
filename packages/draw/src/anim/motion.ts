// A layer at a frame of its level (openspec add-draw-motion, design.md § 4, § 5): itself when it does not evolve;
// else its evolving fields replaced by the state computed between its two steps around that frame (by the time,
// eased), its other fields (mask, effects, strokes, cells, layers, name) kept. Memoised by (timeline, layer, frame):
// on one frame the same object, and on every frame held (before the « Début », after the « Fin ») the SAME object as
// the step's — what the thumbnails' cache and the grouping of a baked mix rely on. One text measure per editor: the
// memo does not key on it.
//
// M9a: the skeleton (the memo, the seam the recipe calls); the interpolation itself is M9b's (tasks 3.1–3.6): until
// then an evolving layer shows its reflection (its « Début ») on every frame.
import type { TextMeasure } from '../geometry/bounds.js';
import type { DrawDocument, Layer, Timeline } from '../types.js';

export interface MotionOptions {
  /** A text's box, measured with its font (a « Compteur » keeps its anchor); default: an estimate. */
  measure?: TextMeasure;
}

/** The computed states of a layer, by frame index, for the timeline they were computed on. */
interface Computed {
  timeline: Timeline | null;
  at: Map<number, Layer>;
}
const computed = new WeakMap<Layer, Computed>();

/** The layer's state on a frame (the evolving fields computed; M9b). */
const stateAt = (_view: DrawDocument, layer: Layer, _index: number, _o: MotionOptions): Layer => layer;

/** The layer at frame `index` of its level (`view`: the level seen as a document, levels/lens.ts; `index` null: a
 *  still level, where nothing evolves). Memoised (see the head comment). */
export function layerAt(view: DrawDocument, layer: Layer, index: number | null, o: MotionOptions = {}): Layer {
  if (!layer.motion || index === null || !view.timeline) return layer;
  let c = computed.get(layer);
  if (!c || c.timeline !== view.timeline) computed.set(layer, (c = { timeline: view.timeline, at: new Map() }));
  let l = c.at.get(index);
  if (!l) c.at.set(index, (l = stateAt(view, layer, index, o)));
  return l;
}
