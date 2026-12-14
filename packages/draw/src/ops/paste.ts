// Copying and pasting layers (openspec add-draw-motion, spec draw-app « Calques : copier et coller »; proposal choice
// 27): a copy is the chosen layers of a level as its current frame shows them (an evolving layer materialised there,
// its evolution with it) and that level's frames in their order; pasting puts COPIES of them into a level — new ids
// (a composition: its whole subtree, `rekeyLayer`), the same name and place, on top of the list. In the level they
// came from their frames are the same; in another level, an evolution's steps, an animated layer's cells and a span
// follow their frame's rank (an evolution whose steps would no longer be distinct keeps the copied frame's state); in
// a still level, an evolution keeps the copied frame's state and an animated layer is refused (`stillLevel`). An
// evolution kept is reflected again: the copy reflects its first step, whatever frame it was copied on. The
// limits refuse as for any addition: the level's layers, the compositions' depth (the project's 40: `withinLevel`).
// The copy carries the stamps and the assets' records its layers use, so a paste still holds after its layers were
// deleted. Where the copies are visible is the editor's to say (its scope: store/funnel.ts). A copy is never pinned.
// A profile without animation (a book's page, spec draw-app « Coller dans un profil sans animation ») takes only still
// layers: an evolution is frozen at its first step, and an animated layer or a composition comes as a picture of its
// first frame — `stillCopyPlan` says what to render (in the copy's own level), the editor renders it, `stillCopy`
// puts the pictures in.
import { withMotion } from '../anim/pose.js';
import { layerBounds, estimateText, type TextMeasure } from '../geometry/bounds.js';
import { makeImage } from '../layers.js';
import { compDepth, layerBlobs, usedStamps } from '../levels/tree.js';
import type { LevelPath } from '../levels/lens.js';
import { remapFrames, rekeyLayer } from '../levels/rekey.js';
import type { EditorProfile } from '../profile.js';
import type { RenderedAsset } from '../rendered.js';
import type { Asset, BlobId, CanvasSpec, DrawDocument, Id, Layer, Rect, Stamp } from '../types.js';
import { layersRefusal, type OpResult } from '../op-result.js';

/** Layers copied from a level: bottom first, the level's frames in their order (none: a still level), the stamps
 *  their cells use, the records of the assets they reference, and the canvas they were on (a composition's plane). */
export interface LayerCopy {
  layers: readonly Layer[];
  frames: readonly Id[];
  stamps: Readonly<Record<Id, Stamp>>;
  assets: Readonly<Record<BlobId, Asset>>;
  canvas: Pick<CanvasSpec, 'width' | 'height'>;
}

/** The copy of the layers `ids` of `view` (a level on its current frame), bottom first; null when none is there. */
export function layerCopy(view: DrawDocument, ids: readonly Id[]): LayerCopy | null {
  const layers = view.layers.filter(l => ids.includes(l.id));
  if (!layers.length) return null;
  const stamps = Object.fromEntries(
    [...usedStamps(layers)].flatMap(id => (view.stamps[id] ? [[id, view.stamps[id]]] : [])),
  );
  const blobs = [...layers.flatMap(layerBlobs), ...Object.values(stamps).flatMap(s => layerBlobs(s.element))];
  const assets = Object.fromEntries(blobs.flatMap(b => (view.assets[b] ? [[b, view.assets[b]]] : [])));
  const canvas = { width: view.canvas.width, height: view.canvas.height };
  return { layers, frames: view.timeline?.frames.map(f => f.id) ?? [], stamps, assets, canvas };
}

/** A layer of the copy rendered on its level's first frame: what, in which box (whole pixels), from which level. */
export interface StillPicture {
  id: Id;
  box: Rect;
  /** The copy's level as a document (its frames, stamps, assets, canvas): what the layer's frame is read in. */
  view: DrawDocument;
  frame: Id | null;
}

/** The copy's level, as a document of its layers. */
function copyLevel(copy: LayerCopy, like: DrawDocument): DrawDocument {
  const frames = copy.frames.map(id => ({ id, ms: 100 }));
  return {
    ...like,
    canvas: { ...like.canvas, ...copy.canvas },
    layers: [...copy.layers],
    timeline: frames.length ? { frames } : null,
    stamps: { ...copy.stamps },
    assets: { ...copy.assets },
  };
}

/** What a profile without animation renders of a copy before it pastes it: each animated layer and composition, on
 *  its level's first frame, in its box there (`like`: the document pasted into, for the parts a copy does not hold). */
export function stillCopyPlan(
  copy: LayerCopy,
  like: DrawDocument,
  measure: TextMeasure = estimateText,
): StillPicture[] {
  const view = copyLevel(copy, like);
  return copy.layers.flatMap(l => {
    if (l.kind !== 'frames' && l.kind !== 'comp') return [];
    const b = layerBounds(l, measure, copy.canvas);
    if (!b || b.w <= 0 || b.h <= 0) return [];
    const x = Math.floor(b.x);
    const y = Math.floor(b.y);
    const box = { x, y, w: Math.max(1, Math.ceil(b.x + b.w) - x), h: Math.max(1, Math.ceil(b.y + b.h) - y) };
    return [{ id: l.id, box, view, frame: copy.frames[0] ?? null }];
  });
}

/** A layer at its first step, without its evolution nor its span (a profile without animation). */
const frozen = (l: Layer): Layer => ({ ...(l.motion ? withMotion(l, l.motion) : l), motion: null, span: null });

/** The copy made still: an evolution frozen at its first step, a span let go, each animated layer and composition
 *  replaced by its picture (`pictures`, by layer id: an image laid exactly on its box, its name kept; one without a
 *  picture left out); no frame, no stamp. */
export function stillCopy(copy: LayerCopy, pictures: ReadonlyMap<Id, { asset: RenderedAsset; box: Rect }>): LayerCopy {
  const assets: Record<BlobId, Asset> = { ...copy.assets };
  const layers = copy.layers.flatMap((l): Layer[] => {
    if (l.kind === 'frames' || l.kind === 'comp') {
      const p = pictures.get(l.id);
      if (!p) return [];
      const { box, asset } = p;
      assets[asset.id] = asset.meta;
      const at = {
        x: box.x + box.w / 2,
        y: box.y + box.h / 2,
        scaleX: box.w / asset.meta.w,
        scaleY: box.h / asset.meta.h,
      };
      const image = makeImage({ layers: [] }, { asset: asset.id, w: asset.meta.w, h: asset.meta.h }, at);
      return [{ ...image, id: l.id, name: l.name, hidden: l.hidden, opacity: 1 }];
    }
    return [frozen(l)];
  });
  return { layers, frames: [], stamps: {}, assets, canvas: copy.canvas };
}

/** The frames of the copy's level → the frames of `view` (the same ids when they are its own; else by rank, those
 *  past its end left out). */
function frameMap(view: DrawDocument, from: readonly Id[]): Map<Id, Id> {
  const to = view.timeline?.frames.map(f => f.id) ?? [];
  const own = new Set(to);
  if (from.every(id => own.has(id))) return new Map(from.map(id => [id, id]));
  return new Map(from.flatMap((id, i) => (i < to.length ? [[id, to[i]] as const] : [])));
}

/** The steps still on distinct frames of the level, in its order. */
function stepsHold(view: DrawDocument, l: Layer): boolean {
  if (!l.motion) return true;
  const at = l.motion.keys.map(k => view.timeline?.frames.findIndex(f => f.id === k.frame) ?? -1);
  return at.every((i, k) => i >= 0 && (k === 0 || i > at[k - 1]));
}

/** One copied layer brought into `view`: its frame references followed (`remapFrames` leaves a span bound or a step
 *  the map does not name as it was), then what does not hold there let go — a span past the level's frames (every
 *  frame), an evolution whose steps are no longer distinct (the copied frame's state, materialised); an evolution
 *  kept reflects its first step again (`withMotion`). */
function broughtIn(view: DrawDocument, l: Layer, map: ReadonlyMap<Id, Id>): Layer {
  const own = new Set(view.timeline?.frames.map(f => f.id));
  let n = remapFrames(l, map);
  if (n.span && 'from' in n.span && !(own.has(n.span.from) && own.has(n.span.to))) n = { ...n, span: null };
  if (n.motion && !stepsHold(view, n)) n = { ...n, motion: null };
  return n.motion ? withMotion(n, n.motion) : n;
}

/** Copies of the copy's layers on top of `view`'s list (the level at `level`), chosen by the editor (`ids`, in the
 *  copy's order); a profile without animation freezes their evolutions. Refused past the level's layers, past the
 *  compositions' depth, and for an animated layer into a still level. */
export function pasteLayers(
  view: DrawDocument,
  given: LayerCopy,
  level: LevelPath,
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const copy = profile.animation
    ? given
    : { ...given, layers: given.layers.map(l => (l.kind === 'frames' || l.kind === 'comp' ? l : frozen(l))) };
  if (!copy.layers.length) return { ok: true, doc: view, ids: [] };
  const count = view.layers.length + copy.layers.length;
  if (count > profile.limits.layers)
    return { ok: false, refusal: layersRefusal(profile.limits.layers, view.layers.length) };
  const depth = profile.comp?.depth ?? 0;
  if (copy.layers.some(l => l.kind === 'comp' && level.length + compDepth(l) > depth))
    return { ok: false, refusal: { kind: 'depth', limit: depth } };
  if (!view.timeline && copy.layers.some(l => l.kind === 'frames'))
    return { ok: false, refusal: { kind: 'stillLevel' } };
  const map = frameMap(view, copy.frames);
  const copies = copy.layers.map(l => ({ ...rekeyLayer(broughtIn(view, l, map)), pin: null }));
  const doc: DrawDocument = {
    ...view,
    layers: [...view.layers, ...copies],
    stamps: { ...copy.stamps, ...view.stamps },
    assets: { ...copy.assets, ...view.assets },
  };
  return { ok: true, doc, ids: copies.map(l => l.id) };
}
