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
// deleted. Where the copies are visible is the editor's to say (its scope: store/funnel.ts).
import { withMotion } from '../anim/pose.js';
import { compDepth, layerBlobs, usedStamps } from '../levels/tree.js';
import type { LevelPath } from '../levels/lens.js';
import { remapFrames, rekeyLayer } from '../levels/rekey.js';
import type { EditorProfile } from '../profile.js';
import type { Asset, BlobId, DrawDocument, Id, Layer, Stamp } from '../types.js';
import { layersRefusal, type OpResult } from '../op-result.js';

/** Layers copied from a level: bottom first, the level's frames in their order (none: a still level), the stamps
 *  their cells use and the records of the assets they reference. */
export interface LayerCopy {
  layers: readonly Layer[];
  frames: readonly Id[];
  stamps: Readonly<Record<Id, Stamp>>;
  assets: Readonly<Record<BlobId, Asset>>;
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
  return { layers, frames: view.timeline?.frames.map(f => f.id) ?? [], stamps, assets };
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

/** Copies of `copy`'s layers on top of `view`'s list (the level at `level`), chosen by the editor (`ids`, in the
 *  copy's order). Refused past the level's layers, past the compositions' depth, and for an animated layer into a
 *  still level. */
export function pasteLayers(
  view: DrawDocument,
  copy: LayerCopy,
  level: LevelPath,
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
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
  const copies = copy.layers.map(l => rekeyLayer(broughtIn(view, l, map)));
  const doc: DrawDocument = {
    ...view,
    layers: [...view.layers, ...copies],
    stamps: { ...copy.stamps, ...view.stamps },
    assets: { ...copy.assets, ...view.assets },
  };
  return { ok: true, doc, ids: copies.map(l => l.id) };
}
