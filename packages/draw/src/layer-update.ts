// The update of one layer with structural sharing — a new root, a new layer list, the touched layer new, everything
// else the same objects; the same document back when nothing changes.
import type { DrawDocument, Id, Layer } from './types.js';

export const layerById = (doc: DrawDocument, id: Id): Layer | undefined => doc.layers.find(l => l.id === id);

/** The layer `id` through `f` (f returns the same layer: no change). */
export function updateLayer(doc: DrawDocument, id: Id, f: (l: Layer) => Layer): DrawDocument {
  const i = doc.layers.findIndex(l => l.id === id);
  if (i < 0) return doc;
  const next = f(doc.layers[i]);
  if (next === doc.layers[i]) return doc;
  const layers = doc.layers.slice();
  layers[i] = next;
  return { ...doc, layers };
}

/** Every layer through `f` (only the changed ones new). */
export function updateLayers(doc: DrawDocument, f: (l: Layer) => Layer): DrawDocument {
  let changed = false;
  const layers = doc.layers.map(l => {
    const n = f(l);
    if (n !== l) changed = true;
    return n;
  });
  return changed ? { ...doc, layers } : doc;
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
