// The level lens (openspec add-draw-motion, design.md § 3): a composition seen AS A DOCUMENT — its layers and its
// timeline, with the document's canvas, stamps, assets, palette and view —, so that every existing operation (add,
// transform, mix, the strip, stamps, spans…) applies to it as it is; its result is written back at its path, the
// chain of parents rebuilt up to the root (structural sharing: nothing else copied). A level is named by its PATH:
// the ids of the compositions from the project down (`[]`: the project).
//
// What a view cannot say alone — the stamps other levels use, the 40 layers of the whole tree — `writeLevel` and
// `withinLevel` take care of. The canvas is shared: an operation changing its SIZE (setFormat, growCanvas) shifts the
// whole tree and runs on the root document, never through a view.
import type { EditorProfile } from '../profile.js';
import { pruneStamps } from '../anim/reshape.js';
import type { OpResult } from '../ops/common.js';
import type { CompLayer, DrawDocument, Id, Layer } from '../types.js';
import { countLayers } from './tree.js';

/** The ids of the compositions from the project down to a level (`[]`: the project). */
export type LevelPath = readonly Id[];

/** The project's level. */
export const PROJECT_LEVEL: LevelPath = [];

export const sameLevel = (a: LevelPath, b: LevelPath) => a.length === b.length && a.every((id, i) => id === b[i]);

/** The composition among `layers` with this id (undefined: none, or not a composition). */
const compIn = (layers: readonly Layer[], id: Id): CompLayer | undefined => {
  const l = layers.find(x => x.id === id);
  return l?.kind === 'comp' ? l : undefined;
};

/** The composition at the end of `path` (null: the project's path, or a path that no longer exists). */
export function compAt(doc: DrawDocument, path: LevelPath): CompLayer | null {
  let layers: readonly Layer[] = doc.layers;
  let comp: CompLayer | null = null;
  for (const id of path) {
    comp = compIn(layers, id) ?? null;
    if (!comp) return null;
    layers = comp.layers;
  }
  return comp;
}

const views = new WeakMap<DrawDocument, WeakMap<CompLayer, DrawDocument>>();

/** A composition of the level `parent` seen as a document (memoised: the same parent view and composition give the
 *  same view). */
export function compView(parent: DrawDocument, comp: CompLayer): DrawDocument {
  let byComp = views.get(parent);
  if (!byComp) views.set(parent, (byComp = new WeakMap()));
  let v = byComp.get(comp);
  if (!v) byComp.set(comp, (v = { ...parent, layers: comp.layers, timeline: comp.timeline }));
  return v;
}

/** The level at `path` seen as a document (`[]`: the document itself; null: the path no longer exists). Memoised:
 *  the same document gives the same view (React selectors, the engine). */
export function levelView(doc: DrawDocument, path: LevelPath): DrawDocument | null {
  let view = doc;
  for (const id of path) {
    const comp = compIn(view.layers, id);
    if (!comp) return null;
    view = compView(view, comp);
  }
  return view;
}

/** The longest start of `path` that still exists in the document (where the editor goes when its level is gone). */
export function deepestLevel(doc: DrawDocument, path: LevelPath): LevelPath {
  let layers: readonly Layer[] = doc.layers;
  let n = 0;
  for (const id of path) {
    const comp = compIn(layers, id);
    if (!comp) break;
    layers = comp.layers;
    n++;
  }
  return n === path.length ? path : path.slice(0, n);
}

/** Where a layer lives: the path of the level holding it (null: no such layer in the tree). */
export function levelOfLayer(doc: DrawDocument, id: Id): LevelPath | null {
  const find = (layers: readonly Layer[], path: Id[]): Id[] | null => {
    for (const l of layers) {
      if (l.id === id) return path;
      if (l.kind === 'comp') {
        const p = find(l.layers, [...path, l.id]);
        if (p) return p;
      }
    }
    return null;
  };
  return find(doc.layers, []);
}

/** `layers` with the composition at `path` (from them) through `f`; the same list when it gives the same one. */
function replaceComp(layers: Layer[], path: LevelPath, f: (c: CompLayer) => CompLayer): Layer[] {
  const i = layers.findIndex(l => l.id === path[0]);
  const comp = layers[i];
  if (comp?.kind !== 'comp') return layers;
  let next = comp;
  if (path.length === 1) next = f(comp);
  else {
    const inner = replaceComp(comp.layers, path.slice(1), f);
    if (inner !== comp.layers) next = { ...comp, layers: inner };
  }
  if (next === comp) return layers;
  const out = layers.slice();
  out[i] = next;
  return out;
}

/** The view of the level at `path`, after an operation, written into the document: the composition's layers and its
 *  timeline (a view whose timeline became null leaves it as it was: only the project becomes still), its parents
 *  rebuilt up to the root; the canvas, palette, view and assets the view's; the stamps the view's, those it dropped
 *  that another level still uses kept (`pruneStamps` over the tree). The same document when nothing changed; a path
 *  that no longer exists changes nothing. */
export function writeLevel(doc: DrawDocument, path: LevelPath, view: DrawDocument): DrawDocument {
  if (!path.length) return view;
  if (!compAt(doc, path) || view === levelView(doc, path)) return doc;
  const layers = replaceComp(doc.layers, path, c => {
    const timeline = view.timeline ?? c.timeline;
    return view.layers === c.layers && timeline === c.timeline ? c : { ...c, layers: view.layers, timeline };
  });
  const next: DrawDocument = {
    ...doc,
    canvas: view.canvas,
    layers,
    palette: view.palette,
    view: view.view,
    assets: view.assets,
    stamps: view.stamps,
  };
  if (view.stamps === doc.stamps) return same(doc, next) ? doc : next;
  return pruneStamps({ ...next, stamps: { ...doc.stamps, ...view.stamps } });
}

/** The same fields, one by one. */
const same = (a: DrawDocument, b: DrawDocument) => (Object.keys(a) as (keyof DrawDocument)[]).every(k => a[k] === b[k]);

/** The refusal of a tree past the profile's layers — of the level, or of the whole project —, when the operation
 *  added some there (a document already past them is never made to lose any). */
function layerRefusal(doc: DrawDocument, next: DrawDocument, path: LevelPath, profile: EditorProfile): OpResult | null {
  const before = levelView(doc, path)?.layers.length ?? 0;
  const after = levelView(next, path)?.layers.length ?? 0;
  const { layers, allLayers } = profile.limits;
  if (after > layers && after > before) return { ok: false, refusal: { kind: 'layers', limit: layers, count: before } };
  const total = countLayers(next);
  const was = countLayers(doc);
  if (total > allLayers && total > was)
    return { ok: false, refusal: { kind: 'allLayers', limit: allLayers, count: was } };
  return null;
}

/** An operation applied to the level at `path` (seen as a document), its result written into the document, then the
 *  limits only the tree can say: the level's layers (`limits.layers`, for the operations that do not check them) and
 *  the project's (`limits.allLayers`) — refused there, nothing changes. A refusal of the operation is given back; a
 *  path that no longer exists changes nothing. */
export function withinLevel<T extends object>(
  doc: DrawDocument,
  path: LevelPath,
  op: (view: DrawDocument) => OpResult<T>,
  profile: EditorProfile,
): OpResult<T>;
export function withinLevel(
  doc: DrawDocument,
  path: LevelPath,
  op: (view: DrawDocument) => DrawDocument | OpResult,
  profile: EditorProfile,
): OpResult;
export function withinLevel(
  doc: DrawDocument,
  path: LevelPath,
  op: (view: DrawDocument) => DrawDocument | OpResult,
  profile: EditorProfile,
): OpResult {
  const view = levelView(doc, path);
  if (!view) return { ok: true, doc };
  const r = op(view);
  if ('ok' in r && !r.ok) return r;
  const result = 'ok' in r ? r.doc : r;
  const next = writeLevel(doc, path, result);
  if (next === doc) return 'ok' in r ? { ...r, doc } : { ok: true, doc };
  return layerRefusal(doc, next, path, profile) ?? ('ok' in r ? { ...r, doc: next } : { ok: true, doc: next });
}
