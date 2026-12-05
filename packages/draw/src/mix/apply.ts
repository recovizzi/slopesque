// The results of a mix put in the document (plan.ts decides; the editor renders the pictures and runs paper.js): the
// sources replaced by one layer where the topmost of them was — a compound vector, the single path of a boolean, or
// a picture rendered in the plan's box — and « Pixelliser »: one layer rendered straight (its rotation and flips
// taken off, its scale kept) in the box of `planPixelise`, then given back its angle and flips around its centre,
// so its position, angle and size stay and its handles keep its direction (the mockup's correction, NOTES § 0.5).
// A picture bakes the masks, effects and opacity: it starts unmasked, without effects, opaque.
import { makeImage } from '../layers.js';
import { estimateText, maxScale, type TextMeasure } from '../geometry/bounds.js';
import { layerMatrix, rad } from '../geometry/matrix.js';
import { variesInTime } from '../anim/timeline.js';
import { layerById } from '../ops/common.js';
import type { EditorProfile } from '../profile.js';
import type { BlobId, DrawDocument, Id, ImageLayer, Layer, Path, Rect, Transform, VectorLayer } from '../types.js';
import { centredVector, mixSources, rasterBox, type MixReason } from './plan.js';

/** A picture the editor rendered and stored: its blob, its type, its pixels, its bytes. */
export interface MixAsset {
  id: BlobId;
  mime: string;
  w: number;
  h: number;
  bytes: number;
}

/** The document after a mix, and the new layer (null: nothing was done). */
export interface MixResult {
  doc: DrawDocument;
  id: Id | null;
}

/** The layers `ids` replaced by `layer`, put where the topmost of them was. */
export function replaceLayers(doc: DrawDocument, ids: readonly Id[], layer: Layer): DrawDocument {
  const top = doc.layers.findLastIndex(l => ids.includes(l.id));
  if (top < 0) return doc;
  const below = doc.layers.slice(0, top).filter(l => ids.includes(l.id)).length;
  const layers = doc.layers.filter(l => !ids.includes(l.id));
  layers.splice(top - below, 0, layer);
  return { ...doc, layers };
}

const ids = (layers: readonly Layer[]) => layers.map(l => l.id);
const withAsset = (doc: DrawDocument, a: MixAsset): DrawDocument => ({
  ...doc,
  assets: { ...doc.assets, [a.id]: { mime: a.mime, w: a.w, h: a.h, bytes: a.bytes } },
});
const validAsset = (a: MixAsset, box: Rect) =>
  Number.isInteger(a.w) && Number.isInteger(a.h) && a.w > 0 && a.h > 0 && box.w > 0 && box.h > 0;

/** A `vector` plan applied: its layer in place of the chosen layers shown. */
export function applyVectorMix(doc: DrawDocument, chosen: readonly Id[], layer: VectorLayer): MixResult {
  const src = mixSources(doc, chosen);
  return src.length ? { doc: replaceLayers(doc, ids(src), layer), id: layer.id } : { doc, id: null };
}

/** The paints of a layer's top: what a boolean's result is painted with. */
function topPaint(l: Layer): Pick<Path, 'fill' | 'stroke'> {
  switch (l.kind) {
    case 'shape':
    case 'text':
      return { fill: l.fill, stroke: l.stroke };
    case 'vector': {
      const p = l.items.findLast(i => i.fill !== null) ?? l.items.at(-1);
      return { fill: p?.fill ?? null, stroke: p?.stroke ?? null };
    }
    case 'ink':
      return { fill: l.strokes.at(-1)?.colour ?? null, stroke: null };
    default:
      return { fill: null, stroke: null };
  }
}

/** A boolean's result (paper.js's path, on the canvas) in place of the chosen layers shown, in the top layer's
 *  colours, opacity and effects; an empty result changes nothing. */
export function applyBoolean(
  doc: DrawDocument,
  chosen: readonly Id[],
  result: Pick<Path, 'subpaths' | 'rule'>,
): MixResult {
  const src = mixSources(doc, chosen);
  const top = src.at(-1);
  const subpaths = result.subpaths.filter(s => s.nodes.length);
  if (!top || !subpaths.length) return { doc, id: null };
  const paint = topPaint(top);
  const stroke = paint.stroke && { ...paint.stroke, width: paint.stroke.width * maxScale(layerMatrix(top.t)) };
  const path: Path = { id: top.id, subpaths, fill: paint.fill, stroke, rule: result.rule };
  const layer = { ...centredVector(doc, [path]), opacity: top.opacity, effects: top.effects, span: top.span };
  return { doc: replaceLayers(doc, ids(src), layer), id: layer.id };
}

/** A `raster` plan applied: the picture rendered in its box (any resolution: scaled to the box) in place of the
 *  chosen layers shown. */
export function applyRasterMix(doc: DrawDocument, chosen: readonly Id[], r: { asset: MixAsset; box: Rect }): MixResult {
  const src = mixSources(doc, chosen);
  if (!src.length || !validAsset(r.asset, r.box)) return { doc, id: null };
  const { asset, box } = r;
  const at = { x: box.x + box.w / 2, y: box.y + box.h / 2, scaleX: box.w / asset.w, scaleY: box.h / asset.h };
  const image = makeImage(doc, { asset: asset.id, w: asset.w, h: asset.h }, { ...at, lockRatio: true });
  const layer: ImageLayer = { ...image, span: src[0].span };
  return { doc: replaceLayers(withAsset(doc, asset), ids(src), layer), id: layer.id };
}

export type PixelisePlan = { kind: 'raster'; box: Rect; t: Transform } | { kind: 'refused'; reason: MixReason };

/** « Pixelliser »: the transform to render the layer with (straight: no rotation, no flip) and the integer box to
 *  render it in, as it is shown (mask, effects, opacity). Refused: a locked layer, an animated one, a zone (it shows
 *  what is under it), nothing drawn, or a profile without pictures. */
export function planPixelise(
  doc: DrawDocument,
  id: Id,
  profile: EditorProfile,
  measure: TextMeasure = estimateText,
): PixelisePlan {
  const l = layerById(doc, id);
  if (!l) return { kind: 'refused', reason: 'few' };
  if (l.locked) return { kind: 'refused', reason: 'locked' };
  if (variesInTime(doc, l) || l.kind === 'comp') return { kind: 'refused', reason: 'frames' };
  if (l.kind === 'zone') return { kind: 'refused', reason: 'zone' };
  if (!profile.mix.raster) return { kind: 'refused', reason: 'disabled' };
  const t: Transform = { ...l.t, rotation: 0, flipX: false, flipY: false };
  const box = rasterBox([{ ...l, t }], measure);
  return box ? { kind: 'raster', box, t } : { kind: 'refused', reason: 'empty' };
}

/** « Pixelliser » applied: the layer (same id, name, span) becomes the picture rendered straight in `box`, turned
 *  back around the layer's centre: the box's centre c' goes to c + R·F·(c' − c) (R its rotation, F its flips). */
export function applyPixelise(doc: DrawDocument, id: Id, r: { asset: MixAsset; box: Rect }): DrawDocument {
  const l = layerById(doc, id);
  if (!l || l.locked || !validAsset(r.asset, r.box)) return doc;
  const { asset, box } = r;
  const vx = (box.x + box.w / 2 - l.t.x) * (l.t.flipX ? -1 : 1);
  const vy = (box.y + box.h / 2 - l.t.y) * (l.t.flipY ? -1 : 1);
  const a = rad(l.t.rotation);
  const image: ImageLayer = {
    id: l.id,
    name: l.name,
    hidden: l.hidden,
    locked: false,
    opacity: 1,
    t: {
      x: l.t.x + vx * Math.cos(a) - vy * Math.sin(a),
      y: l.t.y + vx * Math.sin(a) + vy * Math.cos(a),
      rotation: l.t.rotation,
      scaleX: box.w / asset.w,
      scaleY: box.h / asset.h,
      flipX: l.t.flipX,
      flipY: l.t.flipY,
      lockRatio: true,
    },
    mask: [],
    effects: [],
    span: l.span,
    motion: null,
    kind: 'image',
    asset: asset.id,
    w: asset.w,
    h: asset.h,
    crop: null,
  };
  const next = withAsset(doc, asset);
  return { ...next, layers: next.layers.map(x => (x.id === id ? image : x)) };
}
