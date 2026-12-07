// The layer list: add (the profile's limit), remove, duplicate, reorder, rename, hide, lock, transform, opacity, ratio.
// A locked layer neither moves nor changes (transform, opacity, content); it can still be shown, hidden, renamed,
// reordered, unlocked or removed.
import { pruneStamps } from '../anim/reshape.js';
import { rekeyLayer } from '../levels/rekey.js';
import { copyName } from '../names.js';
import { NAME_MAX } from '../schema/parts.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Id, Layer, Transform } from '../types.js';
import { updateLayer, updateLayers } from '../layer-update.js';
import { layersRefusal, type OpResult } from '../op-result.js';

const refused = (doc: DrawDocument, profile: EditorProfile) =>
  ({ ok: false, refusal: layersRefusal(profile.limits.layers, doc.layers.length) }) as const;

/** A new layer at `index` (default: on top); refused beyond the profile's layers. */
export function addLayer(doc: DrawDocument, layer: Layer, profile: EditorProfile, index?: number): OpResult {
  if (doc.layers.length >= profile.limits.layers) return refused(doc, profile);
  const layers = doc.layers.slice();
  layers.splice(Math.max(0, Math.min(index ?? layers.length, layers.length)), 0, layer);
  return { ok: true, doc: { ...doc, layers } };
}

/** Layers removed (unknown ids ignored), a composition with its whole subtree; the stamps no cell uses any more go
 *  (over the tree: those of another level are kept, levels/lens.ts). */
export function removeLayers(doc: DrawDocument, ids: readonly Id[]): DrawDocument {
  const layers = doc.layers.filter(l => !ids.includes(l.id));
  return layers.length === doc.layers.length ? doc : pruneStamps({ ...doc, layers });
}

/** Copies of the layers, each just above its original, same place; refused when they would not all fit. A copied
 *  composition is independent (new ids in its whole subtree, `rekeyLevel`). `ids`: the copies' ids, in the order of
 *  `ids` given. */
export function duplicateLayers(
  doc: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const sources = doc.layers.filter(l => ids.includes(l.id));
  if (!sources.length) return { ok: true, doc, ids: [] };
  if (doc.layers.length + sources.length > profile.limits.layers) return refused(doc, profile);
  const copies = new Map<Id, Layer>();
  for (const l of sources) copies.set(l.id, { ...rekeyLayer(l), name: copyName(l.name) });
  const layers = doc.layers.flatMap(l => {
    const c = copies.get(l.id);
    return c ? [l, c] : [l];
  });
  return { ok: true, doc: { ...doc, layers }, ids: ids.flatMap(id => copies.get(id)?.id ?? []) };
}

/** A layer moved to `index` of the list (0: the bottom), clamped. */
export function moveLayer(doc: DrawDocument, id: Id, index: number): DrawDocument {
  const from = doc.layers.findIndex(l => l.id === id);
  const to = Math.max(0, Math.min(doc.layers.length - 1, Math.round(index)));
  if (from < 0 || from === to) return doc;
  const layers = doc.layers.slice();
  const [l] = layers.splice(from, 1);
  layers.splice(to, 0, l);
  return { ...doc, layers };
}

const indexOf = (doc: DrawDocument, id: Id) => doc.layers.findIndex(l => l.id === id);
/** One step up (towards the top: Alt+↑), or down. */
export const raiseLayer = (doc: DrawDocument, id: Id) =>
  indexOf(doc, id) < 0 ? doc : moveLayer(doc, id, indexOf(doc, id) + 1);
export const lowerLayer = (doc: DrawDocument, id: Id) =>
  indexOf(doc, id) < 0 ? doc : moveLayer(doc, id, indexOf(doc, id) - 1);

/** A new name (trimmed, `NAME_MAX` at most); an empty one changes nothing. */
export function renameLayer(doc: DrawDocument, id: Id, name: string): DrawDocument {
  const n = name.trim().slice(0, NAME_MAX);
  return n ? updateLayer(doc, id, l => (l.name === n ? l : { ...l, name: n })) : doc;
}

export const setHidden = (doc: DrawDocument, id: Id, hidden: boolean) =>
  updateLayer(doc, id, l => (l.hidden === hidden ? l : { ...l, hidden }));

export const setLocked = (doc: DrawDocument, id: Id, locked: boolean) =>
  updateLayer(doc, id, l => (l.locked === locked ? l : { ...l, locked }));

const MIN_SCALE = 1e-3;
const sameT = (a: Transform, b: Transform) => (Object.keys(a) as (keyof Transform)[]).every(k => a[k] === b[k]);

/** Part of a layer's transform (scales kept above 0; finite numbers only); a locked layer does not move. */
export function setTransform(doc: DrawDocument, id: Id, patch: Partial<Transform>): DrawDocument {
  return updateLayer(doc, id, l => {
    if (l.locked) return l;
    const t = { ...l.t };
    for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) {
      const v = patch[k];
      if (v !== undefined && Number.isFinite(v)) t[k] = k.startsWith('scale') ? Math.max(MIN_SCALE, v) : v;
    }
    for (const k of ['flipX', 'flipY', 'lockRatio'] as const) {
      const v = patch[k];
      if (v !== undefined) t[k] = v;
    }
    return sameT(t, l.t) ? l : { ...l, t };
  });
}

/** Layers moved by (dx, dy) (the arrows: 1 px, Maj: 10 px); locked ones stay. */
export function translateLayers(doc: DrawDocument, ids: readonly Id[], dx: number, dy: number): DrawDocument {
  if (!dx && !dy) return doc;
  return updateLayers(doc, l =>
    ids.includes(l.id) && !l.locked ? { ...l, t: { ...l.t, x: l.t.x + dx, y: l.t.y + dy } } : l,
  );
}

/** Opacity 0–1 (clamped); a locked layer keeps its own. */
export function setOpacity(doc: DrawDocument, id: Id, opacity: number): DrawDocument {
  if (!Number.isFinite(opacity)) return doc;
  const o = Math.max(0, Math.min(1, opacity));
  return updateLayer(doc, id, l => (l.locked || l.opacity === o ? l : { ...l, opacity: o }));
}

/** « Bloquer / Débloquer les proportions ». */
export const setLockRatio = (doc: DrawDocument, id: Id, lockRatio: boolean) =>
  updateLayer(doc, id, l => (l.t.lockRatio === lockRatio ? l : { ...l, t: { ...l.t, lockRatio } }));
