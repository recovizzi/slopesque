// What every operation shares: the refusal a limit gives (worded by the editor), and the update of one layer with
// structural sharing — a new root, a new layer list, the touched layer new, everything else the same objects; the
// same document back when nothing changes.
import type { DrawDocument, Id, Layer } from '../types.js';

/** Why an operation was refused: the profile's layer limit of a level (« 10 calques au plus (10/10) ») or of the
 *  whole project (`allLayers`: « 40 calques au plus dans le projet (40/40) »; `count`: the layers there are), the
 *  strokes of one ink layer (`inkStrokes`), or one of its animation limits — the frames (`count`: the frames there
 *  would be), the total length (`ms`: the length there would be), the side of an animated canvas — or no animation at
 *  all in the profile. `bytes` is the project's weight limit (`count`: what it would weigh). Of the evolutions and
 *  the compositions: `depth` (« 3 niveaux de composition au plus »), `steps` (« 8 étapes au plus »), `between` (a
 *  change of an evolving field on a frame that is not a step: « Image intermédiaire — modifiez le Début ou la Fin »),
 *  `comp` (no composition in the profile); `locked` and `spans` (a locked layer, layers of different spans: « Animer
 *  ensemble » takes the same span, like « Mixer »); `stillLevel` (an animated layer pasted into a still level: « Un
 *  calque animé se colle dans une animation »). */
export type Refusal =
  | { kind: 'layers' | 'allLayers' | 'inkStrokes'; limit: number; count: number }
  | { kind: 'depth' | 'steps'; limit: number }
  | { kind: 'between' | 'comp' | 'locked' | 'spans' | 'stillLevel' }
  | { kind: 'frames'; limit: number; count: number }
  | { kind: 'duration'; limit: number; ms: number }
  | { kind: 'side'; limit: number; width: number; height: number }
  | { kind: 'bytes'; limit: number; count: number }
  | { kind: 'animation' };

/** The result of an operation that a limit may refuse (the others return the document). */
export type OpResult<T extends object = object> =
  ({ ok: true; doc: DrawDocument } & T) | { ok: false; refusal: Refusal };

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

/** A layer whose content may change: not locked. */
export const editable = (l: Layer) => !l.locked;

/** The layers `ids` replaced by `layer`, put where the topmost of them was. */
export function replaceLayers(doc: DrawDocument, ids: readonly Id[], layer: Layer): DrawDocument {
  const top = doc.layers.findLastIndex(l => ids.includes(l.id));
  if (top < 0) return doc;
  const below = doc.layers.slice(0, top).filter(l => ids.includes(l.id)).length;
  const layers = doc.layers.filter(l => !ids.includes(l.id));
  layers.splice(top - below, 0, layer);
  return { ...doc, layers };
}
