// « Mixer » and « Combiner » planned (design.md § 8, spec « Mixer, combiner, pixelliser »): what the chosen layers
// become, decided by the model, made by the editor when it needs pixels or paper.js.
// - `vector`: vectors, shapes, ink strokes (their outlines) and texts (their glyphs' outlines, given by the editor's
//   `textPaths`; none given: the text needs pixels) make ONE compound vector whose paths keep their points and their
//   colours, every source's transform applied to the points (stroke widths by the larger axis scale): the result sits
//   exactly where the sources were, centred on its content, without rotation or scale. Their opacity and effects
//   must be the same (kept on the result) and only shadows; an erased layer (its mask) needs pixels.
// - `boolean` (`op` given): the sources' paths on the canvas, bottom to top, for paper.js; `applyBoolean` takes its
//   single path back (the top layer's colours). Vectors only, unmasked.
// - `raster`: anything else — an image, a blur zone, a mask, a pixel effect (blur, gradient, glass, grain), different
//   opacities or effects —: the integer-pixel box (the union of the rotated boxes with their effects, rounded
//   outwards) where the editor renders the sources as shown, glass and grain baked; `applyRasterMix` takes the
//   picture back.
// - `bake` (add-draw-motion design.md § 8): a source varies in time at its level — a composition in an animated
//   level, an evolving layer, an animated layer —: the sources baked frame by frame into one animated layer
//   (mix/bake.ts); their spans may differ. In a still level, a composition is a picture (its first frame): `raster`.
// Hidden layers are left out (they stay as they are). Refused: fewer than two shown layers, a locked one, different
// spans (but for a bake), a kind of mixing the profile does not allow.
import { newId } from '../ids.js';
import { makeVector } from '../layers.js';
import { estimateText, layerBounds, localBounds, maxScale, unionRects, type TextMeasure } from '../geometry/bounds.js';
import { effectPad } from '../geometry/effects.js';
import { applyLinear, applyMatrix, layerMatrix, transformAt, type Matrix } from '../geometry/matrix.js';
import { inkStrokePath } from '../geometry/outline.js';
import { shapePath } from '../geometry/shape-path.js';
import { stillRecipe } from '../anim/recipe.js';
import { variesInTime } from '../anim/timeline.js';
import { isMasked } from '../geometry/mask.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Id, Layer, Path, Rect, Subpath, TextLayer, VectorLayer } from '../types.js';
import { planBake, type BakePlan } from './bake.js';
import { pixelBox, stepsBox } from './box.js';

export const BOOLEAN_OPS = ['union', 'subtract', 'intersect', 'exclude'] as const;
/** « Unir », « Soustraire » (the top removes from the bottom), « Intersection », « Exclure ». */
export type BooleanOp = (typeof BOOLEAN_OPS)[number];

/** A text's glyphs as subpaths in its local plane (the editor's fonts); null: not available. */
export type TextOutline = (l: TextLayer) => Subpath[] | null;

export type MixReason = 'few' | 'locked' | 'frames' | 'zone' | 'spans' | 'disabled' | 'vectors-only' | 'empty';

export interface MixOptions {
  /** « Combiner »: one path from the sources. */
  op?: BooleanOp;
  measure?: TextMeasure;
  textPaths?: TextOutline;
}

/** One source of a boolean: its paths on the canvas. */
export interface BooleanInput {
  id: Id;
  paths: Path[];
}

export type MixPlan =
  | { kind: 'vector'; layer: VectorLayer }
  | { kind: 'boolean'; op: BooleanOp; inputs: BooleanInput[] }
  | { kind: 'raster'; box: Rect }
  | BakePlan
  | { kind: 'refused'; reason: MixReason };

const refused = (reason: MixReason): MixPlan => ({ kind: 'refused', reason });

/** The layers a mix takes: the chosen ones shown, in the document's order (bottom first). */
export const mixSources = (doc: DrawDocument, ids: readonly Id[]): Layer[] =>
  doc.layers.filter(l => ids.includes(l.id) && !l.hidden);

/** A path through a matrix: its points and handles, its stroke width by the larger axis scale. */
export function transformPath(p: Path, m: Matrix, id: Id = p.id): Path {
  const k = maxScale(m);
  return {
    ...p,
    id,
    subpaths: p.subpaths.map(s => ({
      closed: s.closed,
      nodes: s.nodes.map(n => ({
        ...n,
        p: applyMatrix(m, n.p),
        in: n.in && applyLinear(m, n.in),
        out: n.out && applyLinear(m, n.out),
      })),
    })),
    stroke: p.stroke && { ...p.stroke, width: p.stroke.width * k },
  };
}

/** A layer's content as paths in its local plane (null: it needs pixels — an image, an animation, a zone, a text
 *  without its outline). */
export function localPaths(l: Layer, textPaths?: TextOutline): Path[] | null {
  switch (l.kind) {
    case 'vector':
      return l.items;
    case 'shape':
      return [shapePath(l)];
    case 'ink':
      return l.strokes.map(inkStrokePath).filter(p => p.subpaths.length);
    case 'text': {
      const subpaths = textPaths?.(l);
      return subpaths ? [{ id: newId(), subpaths, fill: l.fill, stroke: l.stroke, rule: 'nonzero' }] : null;
    }
    default:
      return null;
  }
}

/** A layer's paths on the canvas, each with a new id (null: it needs pixels). */
export function canvasPaths(l: Layer, textPaths?: TextOutline): Path[] | null {
  const m = layerMatrix(l.t);
  return localPaths(l, textPaths)?.map(p => transformPath(p, m, newId())) ?? null;
}

const sameSpan = (a: Layer['span'], b: Layer['span']) => a === b || JSON.stringify(a) === JSON.stringify(b);
const sameEffects = (a: Layer, b: Layer) => JSON.stringify(a.effects) === JSON.stringify(b.effects);

/** The compound vector of the sources, or null when it needs pixels. */
function vectorMix(doc: DrawDocument, src: Layer[], textPaths?: TextOutline): VectorLayer | null {
  const first = src[0];
  const alike = src.every(l => l.opacity === first.opacity && sameEffects(l, first) && !isMasked(l));
  if (!alike || first.effects.some(e => e.kind !== 'shadow')) return null;
  const items: Path[] = [];
  for (const l of src) {
    const paths = canvasPaths(l, textPaths);
    if (!paths) return null;
    items.push(...paths);
  }
  if (!items.length) return null;
  return { ...centredVector(doc, items), opacity: first.opacity, effects: first.effects, span: first.span };
}

/** A new vector of paths given on the canvas, centred on them (its origin at their box's centre, no rotation). */
export function centredVector(doc: DrawDocument, items: Path[]): VectorLayer {
  const at = makeVector(doc, items, transformAt(0, 0));
  const r = localBounds(at);
  const c = r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : { x: 0, y: 0 };
  const shift: Matrix = [1, 0, 0, 1, -c.x, -c.y];
  return { ...at, t: transformAt(c.x, c.y), items: items.map(p => transformPath(p, shift)) };
}

/** The integer-pixel box of layers as shown on the canvas, their effects included (null: nothing drawn). */
export function rasterBox(layers: readonly Layer[], measure: TextMeasure = estimateText): Rect | null {
  const r = unionRects(
    layers.map(l => {
      const b = layerBounds(l, measure);
      const pad = effectPad(l);
      return b && { x: b.x - pad, y: b.y - pad, w: b.w + 2 * pad, h: b.h + 2 * pad };
    }),
  );
  if (!r) return null;
  const x = Math.floor(r.x);
  const y = Math.floor(r.y);
  return { x, y, w: Math.max(1, Math.ceil(r.x + r.w) - x), h: Math.max(1, Math.ceil(r.y + r.h) - y) };
}

/** The plan of mixing (or, with `op`, combining) the chosen layers (see the head comment). */
export function planMix(doc: DrawDocument, ids: readonly Id[], profile: EditorProfile, o: MixOptions = {}): MixPlan {
  const src = mixSources(doc, ids);
  if (src.length < 2) return refused('few');
  if (src.some(l => l.locked)) return refused('locked');
  if (src.some(l => variesInTime(doc, l))) return o.op ? refused('frames') : planBake(doc, ids, profile, o);
  if (!src.every(l => sameSpan(l.span, src[0].span))) return refused('spans');
  if (o.op) {
    if (!profile.mix.booleans) return refused('disabled');
    const inputs: BooleanInput[] = [];
    for (const l of src) {
      const paths = isMasked(l) ? null : canvasPaths(l, o.textPaths);
      if (!paths) return refused('vectors-only');
      inputs.push({ id: l.id, paths });
    }
    return { kind: 'boolean', op: o.op, inputs };
  }
  const vector = profile.mix.vector ? vectorMix(doc, src, o.textPaths) : null;
  if (vector) return { kind: 'vector', layer: vector };
  if (!profile.mix.raster) return refused('disabled');
  const box = src.some(l => l.kind === 'comp') ? stillBox(doc, src, o.measure) : rasterBox(src, o.measure);
  return box ? { kind: 'raster', box } : refused('empty');
}

/** The integer-pixel box of layers of a still level as its picture shows them (a composition: its first frame). */
function stillBox(doc: DrawDocument, layers: readonly Layer[], measure?: TextMeasure): Rect | null {
  const steps = stillRecipe(doc, { measure }).steps.filter(s => layers.some(l => l.id === s.layer.id));
  const r = stepsBox(steps, doc.canvas, undefined, measure);
  return r && pixelBox(r);
}
