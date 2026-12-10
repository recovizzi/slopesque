// A layer at a frame of its level (openspec add-draw-motion, design.md § 4, § 5): itself when it does not evolve;
// else its evolving fields replaced by the state computed between its two steps around that frame, its other fields
// (mask, effects, strokes, cells, layers, name) kept. The progress is read BY THE TIME (frame starts in ms: frames
// inserted between two steps are interpolated, Durée… keeps the speed) and eased ONCE for the whole evolution
// (decision 37, ease.ts `passageEase`): at frame i, x = (T_i − T_Début) / (T_Fin − T_Début), its progress ease(x); a
// frame between steps a and b is read between their progresses, e = (ease(x) − ease(x_a)) / (ease(x_b) − ease(x_a));
// before the first step its state, after the last its state, on a step its EXACT state. Memoised by (timeline, layer, frame): on one frame the same object, and on every
// frame held (before the « Début », after the « Fin », a « D'un coup » passage) the SAME object as the step's — the
// « Début »'s being the layer itself (it reflects its first step) — what the thumbnails' cache and the grouping of a
// baked mix rely on. A computed state depends on the text measure (an evolving text keeps its anchor by it): the memo
// keys on the measure too (`byMeasure`), so a state computed with an estimate is never given for a measured one, and
// the same calls in any order give the same states.
import type { TextMeasure } from '../geometry/bounds.js';
import { estimateText } from '../geometry/bounds.js';
import { anchoredTransform, revealedTransform } from '../geometry/text.js';
import type { DrawDocument, Layer, Pose, TextLayer, TextMode, Timeline } from '../types.js';
import { frameStarts } from './timeline.js';
import { evolutionEase, passageEase } from './ease.js';
import { mixLayer, type Drawn, type Mixed } from './interpolate.js';
import { poseOf, posed } from './pose.js';
import { passageTravel } from './rotation.js';
import { firstGraphemes, resolveTextMode } from './text-motion.js';

export interface MotionOptions {
  /** A text's box, measured with its font (a « Compteur » keeps its anchor); default: an estimate. */
  measure?: TextMeasure;
}

/** The measure a computed state is made with: the one given, else the estimate. */
export const measureOf = (o: MotionOptions): TextMeasure => o.measure ?? estimateText;

/** A memo per text measure: what was computed with one measure is never given for another. */
export function byMeasure<K extends object, V>() {
  const all = new WeakMap<TextMeasure, WeakMap<K, V>>();
  return (measure: TextMeasure, key: K, make: () => V): V => {
    let byKey = all.get(measure);
    if (!byKey) all.set(measure, (byKey = new WeakMap()));
    let v = byKey.get(key);
    if (v === undefined) byKey.set(key, (v = make()));
    return v;
  };
}

/** The computed states of a layer, by frame index, for the timeline they were computed on. */
interface Computed {
  timeline: Timeline;
  /** Its steps' frame indices (-1: a frame not in the timeline). */
  at: number[];
  /** Each step's state (the « Début »'s: the layer itself): no measure in it. */
  keys: Mixed[];
  /** The states between the steps, per measure. */
  frames: WeakMap<TextMeasure, Map<number, Mixed>>;
}
const computed = new WeakMap<Layer, Computed>();
/** What the recipe draws of a layer `layerAt` made on a frame, when it is more than the layer itself (a « Fondu »: two
 *  texts; a « Machine à écrire »: its revealed graphemes): `drawnOfShown`. */
const drawnOf = new WeakMap<Layer, readonly Drawn[]>();

function computedOf(layer: Layer, timeline: Timeline): Computed {
  let c = computed.get(layer);
  if (!c || c.timeline !== timeline) {
    const ids = new Map(timeline.frames.map((f, i) => [f.id, i]));
    const keys = layer.motion?.keys ?? [];
    const states = keys.map((k, i) => {
      const l = i === 0 ? layer : posed(layer, k.pose);
      return { layer: l, drawn: [{ layer: l, reveal: null }] };
    });
    c = { timeline, at: keys.map(k => ids.get(k.frame) ?? -1), keys: states, frames: new WeakMap() };
    computed.set(layer, c);
  }
  return c;
}

/** Where a frame is in an evolution: the passage `k` (from step k to step k + 1), its eased progress `e` in that
 *  passage (0 before the first step, 1 after the last), and the step on that frame (-1: none). */
export interface PassageProgress {
  k: number;
  e: number;
  step: number;
}

function progressOf(c: Computed, layer: Layer, index: number): PassageProgress {
  const at = c.at;
  const last = at.length - 1;
  if (index <= at[0]) return { k: 0, e: 0, step: index === at[0] ? 0 : -1 };
  if (index >= at[last]) return { k: Math.max(0, last - 1), e: 1, step: index === at[last] ? last : -1 };
  let k = 0;
  while (k < last - 1 && at[k + 1] <= index) k++;
  if (index === at[k]) return { k, e: 0, step: k };
  const s = frameStarts(c.timeline);
  const x = (i: number) => (s[i] - s[at[0]]) / (s[at[last]] - s[at[0]]);
  return { k, e: passageEase(evolutionEase(layer.motion!), x(index), x(at[k]), x(at[k + 1])), step: -1 };
}

/** The state of an evolving layer on frame `index` of its level (null: it does not evolve there). */
function mixedAt(view: DrawDocument, layer: Layer, index: number, o: MotionOptions): Mixed | null {
  if (!layer.motion || !view.timeline) return null;
  const c = computedOf(layer, view.timeline);
  if (c.at.some(i => i < 0)) return null;
  const measure = measureOf(o);
  let frames = c.frames.get(measure);
  if (!frames) c.frames.set(measure, (frames = new Map()));
  let m = frames.get(index);
  if (!m) {
    const { k, e, step } = progressOf(c, layer, index);
    const held = step >= 0 ? step : e === 0 ? k : e === 1 ? k + 1 : -1;
    if (held >= 0) m = c.keys[held];
    else {
      const keys = layer.motion.keys;
      const seed = `${layer.id}:${view.timeline.frames[index]?.id ?? index}`;
      m = mixLayer(layer, keys[k], keys[k + 1], e, { measure, seed, travel: passageTravel(keys, k) });
      if (m.drawn.length !== 1 || m.drawn[0].layer !== m.layer || m.drawn[0].reveal) drawnOf.set(m.layer, m.drawn);
    }
    frames.set(index, m);
  }
  return m;
}

/** The layer at frame `index` of its level (`view`: the level seen as a document, levels/lens.ts; `index` null: a
 *  still level, where nothing evolves). Memoised (see the head comment). A « Fondu » text: the more visible of its
 *  two texts, at the layer's opacity; a « Machine à écrire »: its whole text (what it reveals: `drawnAt`). */
export function layerAt(view: DrawDocument, layer: Layer, index: number | null, o: MotionOptions = {}): Layer {
  if (index === null) return layer;
  return mixedAt(view, layer, index, o)?.layer ?? layer;
}

/** What the recipe draws of a layer on a frame: itself, or its state — one layer, two for a « Fondu » text, a text
 *  revealing its first graphemes for a « Machine à écrire ». */
export function drawnAt(view: DrawDocument, layer: Layer, index: number | null, o: MotionOptions = {}): Drawn[] {
  const m = index === null ? null : mixedAt(view, layer, index, o);
  return m ? m.drawn : [{ layer, reveal: null }];
}

/** What the recipe draws of a layer shown on a frame (one of a frame view's, `layerAt`'s), when it is more than the
 *  layer itself — the two texts of a « Fondu », a « Machine à écrire » revealing its first graphemes —; null: the
 *  layer as it is. The canvas draws a frame view's layers by it, as the recipe does. */
export const drawnOfShown = (layer: Layer): readonly Drawn[] | null => drawnOf.get(layer) ?? null;

/** Where frame `index` is in the layer's evolution (null: it does not evolve there). The banner's « ▾ » opens the
 *  options of passage `k`. */
export function passageAt(view: DrawDocument, layer: Layer, index: number): PassageProgress | null {
  if (!layer.motion || !view.timeline) return null;
  const c = computedOf(layer, view.timeline);
  return c.at.some(i => i < 0) ? null : progressOf(c, layer, index);
}

/** The frame indices of the layer's steps in its level (empty: no evolution). */
export function stepIndices(view: DrawDocument, layer: Layer): readonly number[] {
  return layer.motion && view.timeline ? computedOf(layer, view.timeline).at : [];
}

/** The layer as ONE still state on a frame: `layerAt`, a « Machine à écrire » text showing only what it reveals, a
 *  « Brouillage » the nearer step's text (anchored where it reads from). What « Retirer l'évolution » keeps, and what a step computed there holds. */
export function stillAt(view: DrawDocument, layer: Layer, index: number, o: MotionOptions = {}): Layer {
  const at = layerAt(view, layer, index, o);
  const d = drawnAt(view, layer, index, o);
  if (at.kind !== 'text') return at;
  const measure = measureOf(o);
  if (d.length === 1 && d[0].reveal) return revealedText(at, d[0].reveal.graphemes, measure);
  const text = unscrambled(view, layer, index);
  if (text === null) return at;
  const shown: TextLayer = { ...at, text };
  return { ...shown, t: anchoredTransform(at, measure(at), measure(shown)) };
}

/** A « Machine à écrire » text as one still state: only its first `graphemes`, its typed graphemes where the whole
 *  text's layout draws them (`revealedTransform`). The one rule of `stillAt` and of the stamps a mix leaves. */
export function revealedText(l: TextLayer, graphemes: number, measure: TextMeasure = estimateText): TextLayer {
  const shown: TextLayer = { ...l, text: firstGraphemes(l.text, graphemes) };
  return { ...shown, t: revealedTransform(l, shown, measure) };
}

/** A « Brouillage » text's still state on a frame: the nearer step's text (never characters drawn by chance); null:
 *  not scrambling there. */
function unscrambled(view: DrawDocument, layer: Layer, index: number): string | null {
  const p = passageAt(view, layer, index);
  const keys = layer.motion?.keys;
  if (!p || !keys || p.step >= 0) return null;
  const [a, b] = [keys[p.k].pose, keys[p.k + 1].pose];
  if (a.kind !== 'text' || b.kind !== 'text' || resolveTextMode(a.text, b.text, a.mode) !== 'scramble') return null;
  return p.e < 0.5 ? a.text : b.text;
}

/** The pose of the layer on a frame (a step computed there: « Aller-retour », a composition's bounds), with the text
 *  mode `mode`. A shape between two sorts of shape (a vector there) holds the nearer step's pose, at the frame's
 *  place. */
export function poseAt(
  view: DrawDocument,
  layer: Layer,
  index: number,
  mode: TextMode = 'auto',
  o: MotionOptions = {},
): Pose {
  const s = stillAt(view, layer, index, o);
  if (s.kind === layer.kind || !layer.motion) return poseOf(s, mode);
  const p = passageAt(view, layer, index)!;
  const near = layer.motion.keys[p.e < 0.5 ? p.k : p.k + 1].pose;
  return near.kind === 'text' ? { ...near, t: s.t, opacity: s.opacity, mode } : { ...near, t: s.t, opacity: s.opacity };
}

/** The path of the layer's centre through its evolution, one point per frame from its first step to its last (their
 *  spacing shows the ease): the overlay's trajectory, in the level's plane. */
export function trajectory(
  view: DrawDocument,
  layer: Layer,
  o: MotionOptions = {},
): { index: number; x: number; y: number }[] {
  const at = stepIndices(view, layer);
  if (at.length < 2 || at.some(i => i < 0)) return [];
  const out = [];
  for (let i = at[0]; i <= at[at.length - 1]; i++) {
    const { x, y } = layerAt(view, layer, i, o).t;
    out.push({ index: i, x, y });
  }
  return out;
}
