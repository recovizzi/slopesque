// The animated layer's cells and their stamps (design.md § 9, animation.md § 2.3, § 4): « Mixer dans l'animation »
// keeps the layer once as a stamp and adds it to the cells of the chosen frames (no pixel copied, undone by the
// history); the brush and the eraser on the animated layer stamp the selection's cells the same way. A stamp lives in
// the animated layer's local plane (it moves with it); its mode lays it on the cell in the cell's order: `over`,
// `under` (slipped beneath what is there), `erase`. A cell of `FLATTEN_AT` stamps or more is flattened: the editor
// renders it (base and stamps, at the layer's w × h), `applyFlatten` makes that picture its base.
// An evolving layer mixed into frames (add-draw-motion design.md § 8) leaves on each frame a stamp of its state
// there (one stamp per distinct state, without evolution, no pixel); into an evolving animated layer, each frame's
// stamp is placed in that layer's plane at its state on that frame. A composition is flattened with the cells
// instead (two times: mix/comp-into-frames.ts).
import { newId } from '../ids.js';
import { objectRefs } from '../refs.js';
import { invertMatrix, layerMatrix, multiplyMatrix, normaliseAngle, type Matrix } from '../geometry/matrix.js';
import { layerById, updateLayer } from '../layer-update.js';
import type { Cell, DrawDocument, FramesLayer, Id, Layer, Stamp, StampMode, Transform } from '../types.js';
import { layerAt } from './motion.js';
import type { Reveal } from './interpolate.js';
import { levelRecipe } from './recipe.js';
import { pruneStamps } from './reshape.js';
import type { RenderedAsset } from '../rendered.js';
import { frameIndex, framesOf, orderedFrames } from './timeline.js';

/** A cell with this many stamps or more is flattened. */
export const FLATTEN_AT = 32;

/** The transform of a matrix without skew (a skew, from a frames layer stretched unevenly under a turned element, is
 *  dropped); a mirror is kept as a vertical flip, which with the angle draws the same. */
export function decomposeMatrix(m: Matrix, lockRatio = false): Transform {
  const [a, b, c, d, x, y] = m;
  const r = Math.atan2(b, a);
  const sy = -c * Math.sin(r) + d * Math.cos(r);
  return {
    x,
    y,
    rotation: normaliseAngle((r * 180) / Math.PI),
    scaleX: Math.max(1e-6, Math.hypot(a, b)),
    scaleY: Math.max(1e-6, Math.abs(sy)),
    flipX: false,
    flipY: sy < 0,
    lockRatio,
  };
}

/** An element placed on the canvas, moved into the animated layer's local plane (its span dropped). */
export function intoLayerPlane(element: Layer, frames: FramesLayer): Layer {
  const m = multiplyMatrix(invertMatrix(layerMatrix(frames.t)), layerMatrix(element.t));
  return { ...element, t: decomposeMatrix(m, element.t.lockRatio), span: null };
}

/** The stamp added to the given frames' cells of an animated layer (a frame without a cell: a blank one first). */
function stamp(doc: DrawDocument, frames: FramesLayer, ids: readonly Id[], element: Layer, mode: StampMode) {
  const id = newId();
  const cells = { ...frames.cells };
  for (const f of ids) {
    const c: Cell = cells[f] ?? { base: { from: 'blank' }, stamps: [] };
    cells[f] = { ...c, stamps: [...c.stamps, id] };
  }
  const local = intoLayerPlane(element, frames);
  const next = updateLayer(doc, frames.id, () => ({ ...frames, cells }));
  return { ...next, stamps: { ...next.stamps, [id]: { element: local, mode } } };
}

/** A text as « Machine à écrire » shows it: its first graphemes only (any other layer as it is). */
function revealed(l: Layer, r: Reveal | null): Layer {
  if (!r || l.kind !== 'text') return l;
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(l.text)];
  return {
    ...l,
    text: graphemes
      .slice(0, r.graphemes)
      .map(g => g.segment)
      .join(''),
  };
}

/** The layer's states on the given frames stamped into an animated layer's cells (see the head comment): its steps
 *  on each frame (its recipe there, its span aside: a « Fondu » two), placed in the animated layer's plane at its
 *  state on that frame; frames drawing the same objects share their stamps. */
function stampStates(doc: DrawDocument, frames: FramesLayer, ids: readonly Id[], layer: Layer, mode: StampMode) {
  const solo: DrawDocument = { ...doc, layers: [{ ...layer, span: null, hidden: false }] };
  const ref = objectRefs();
  const made = new Map<string, Id[]>();
  const cells = { ...frames.cells };
  const stamps: Record<Id, Stamp> = { ...doc.stamps };
  for (const f of ids) {
    const i = frameIndex(doc, f);
    const at = layerAt(doc, frames, i);
    const plane = at.kind === 'frames' ? at : frames;
    const steps = levelRecipe(solo, i).steps.flatMap(s => (s.kind === 'layer' ? [s] : []));
    const key = [ref(plane), ...steps.map(s => `${ref(s.layer)}.${s.reveal?.graphemes ?? ''}`)].join('|');
    let added = made.get(key);
    if (!added) {
      added = steps.map(s => {
        const id = newId();
        const element = { ...intoLayerPlane(revealed(s.layer, s.reveal), plane), hidden: layer.hidden, motion: null };
        stamps[id] = { element, mode };
        return id;
      });
      made.set(key, added);
    }
    const c: Cell = cells[f] ?? { base: { from: 'blank' }, stamps: [] };
    cells[f] = { ...c, stamps: [...c.stamps, ...added] };
  }
  const next = updateLayer(doc, frames.id, () => ({ ...frames, cells }));
  return { ...next, stamps };
}

/** The animated layer a layer mixes into: `into`, or the nearest one below it, else the nearest above. */
export function mixTarget(doc: DrawDocument, index: number, into?: Id): FramesLayer | null {
  const all = doc.layers.flatMap((l, i) => (l.kind === 'frames' ? [{ l, i }] : []));
  const t = into ? all.find(x => x.l.id === into) : (all.filter(x => x.i < index).pop() ?? all.find(x => x.i > index));
  return t?.l ?? null;
}

/** « Mixer dans l'animation »: the layer drawn into the chosen frames of an animated layer (`into`, else the nearest
 *  below, else above), over it when it is above in the list, under it otherwise; then it leaves the list. An evolving
 *  layer leaves its state of each frame (see the head comment). A frames layer, a composition (flattened:
 *  `planCompIntoFrames`), a locked animated layer, no frame: nothing changes. */
export function mixIntoFrames(doc: DrawDocument, id: Id, ids: readonly Id[], into?: Id): DrawDocument {
  const sel = orderedFrames(doc, ids);
  const index = doc.layers.findIndex(l => l.id === id);
  const layer = doc.layers[index];
  if (!sel.length || !layer || layer.kind === 'frames' || layer.kind === 'comp') return doc;
  const target = mixTarget(doc, index, into);
  if (!target || target.locked) return doc;
  const mode = index > doc.layers.indexOf(target) ? 'over' : 'under';
  const evolving = layer.motion || target.motion;
  const next = evolving ? stampStates(doc, target, sel, layer, mode) : stamp(doc, target, sel, layer, mode);
  return { ...next, layers: next.layers.filter(l => l.id !== id) };
}

/** The brush (`over`, an ink element) or the eraser (`erase`) on the animated layer: the element, placed on the
 *  canvas, stamped on the selected frames' cells. A locked layer, no frame: nothing changes. */
export function stampFrames(
  doc: DrawDocument,
  id: Id,
  ids: readonly Id[],
  element: Layer,
  mode: Exclude<StampMode, 'under'>,
): DrawDocument {
  const sel = orderedFrames(doc, ids);
  const frames = layerById(doc, id);
  if (!sel.length || frames?.kind !== 'frames' || frames.locked) return doc;
  return stamp(doc, frames, sel, element, mode);
}

/** The stamps `next` has that `prev` had not, each with the animated layer whose cells hold it (a stamp no cell holds
 *  is left out): what « Aussi sur » refers to after a stroke or a « Mixer dans l'animation ». */
export function addedStamps(prev: DrawDocument, next: DrawDocument): { layer: Id; stamps: Id[] }[] {
  const fresh = Object.keys(next.stamps).filter(id => !(id in prev.stamps));
  const out: { layer: Id; stamps: Id[] }[] = [];
  for (const l of next.layers) {
    if (l.kind !== 'frames') continue;
    const held = new Set(Object.values(l.cells).flatMap(c => c.stamps));
    const stamps = fresh.filter(id => held.has(id));
    if (stamps.length) out.push({ layer: l.id, stamps });
  }
  return out;
}

/** The same stamps (not copies) added to more frames' cells of an animated layer, those already holding a stamp
 *  skipped; a stamp the document no longer has, a locked layer, nothing to add: nothing changes. */
export function restampFrames(doc: DrawDocument, id: Id, stamps: readonly Id[], ids: readonly Id[]): DrawDocument {
  const layer = layerById(doc, id);
  const live = stamps.filter(s => s in doc.stamps);
  const sel = orderedFrames(doc, ids);
  if (layer?.kind !== 'frames' || layer.locked || !live.length || !sel.length) return doc;
  const cells = { ...layer.cells };
  let changed = false;
  for (const f of sel) {
    const c: Cell = cells[f] ?? { base: { from: 'blank' }, stamps: [] };
    const missing = live.filter(s => !c.stamps.includes(s));
    if (!missing.length) continue;
    cells[f] = { ...c, stamps: [...c.stamps, ...missing] };
    changed = true;
  }
  return changed ? updateLayer(doc, id, () => ({ ...layer, cells })) : doc;
}

/** A cell to flatten: its layer, a frame showing it, the cell itself (as it was when it was rendered). */
export interface FlattenTarget {
  layer: Id;
  frame: Id;
  cell: Cell;
}

/** The cells of `FLATTEN_AT` stamps or more, each once (linked cells: the first frame showing it). */
export function cellsToFlatten(doc: DrawDocument): FlattenTarget[] {
  const out: FlattenTarget[] = [];
  for (const l of doc.layers) {
    if (l.kind !== 'frames') continue;
    const seen = new Set<Cell>();
    for (const f of framesOf(doc)) {
      const cell = l.cells[f.id];
      if (!cell || cell.stamps.length < FLATTEN_AT || seen.has(cell)) continue;
      seen.add(cell);
      out.push({ layer: l.id, frame: f.id, cell });
    }
  }
  return out;
}

/** The rendered picture of a cell becomes its base, its stamps gone (every frame linked to that cell too). A cell
 *  that changed since it was rendered: nothing changes (the editor asks `cellsToFlatten` again). */
export function applyFlatten(doc: DrawDocument, target: FlattenTarget, asset: RenderedAsset): DrawDocument {
  const l = layerById(doc, target.layer);
  if (l?.kind !== 'frames' || l.cells[target.frame] !== target.cell) return doc;
  const flat: Cell = { base: { from: 'flat', asset: asset.id }, stamps: [] };
  const cells = Object.fromEntries(Object.entries(l.cells).map(([f, c]) => [f, c === target.cell ? flat : c]));
  const next = updateLayer(doc, l.id, () => ({ ...l, cells }));
  return pruneStamps({ ...next, assets: { ...next.assets, [asset.id]: asset.meta } });
}
