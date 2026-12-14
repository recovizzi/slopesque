// The layer tree (openspec add-draw-motion, design.md § 1, § 3, § 9): the project's layers and, inside each
// composition, its own — at any depth. What walks the document walks this tree: the layer count of the 40, the
// blobs a document references, the stamps its cells use, the frame ids of every timeline, a change made to every
// layer (the canvas shifted). A composition's plane is the canvas (its layers in canvas pixels), its local origin the
// canvas' centre, its transform placing that origin in its parent: `compMatrix`.
import { compCentring, type CanvasSize } from '../geometry/bounds.js';
import { layerMatrix, multiplyMatrix, type Matrix } from '../geometry/matrix.js';
import { richBlobs } from '../rich-text.js';
import type { BlobId, CompLayer, DrawDocument, Id, Layer, Timeline } from '../types.js';

/** Every layer of the tree, depth first, a composition before its own layers (from the bottom to the top). */
export function treeLayers(layers: readonly Layer[]): Layer[] {
  const out: Layer[] = [];
  const walk = (ls: readonly Layer[]) => {
    for (const l of ls) {
      out.push(l);
      if (l.kind === 'comp') walk(l.layers);
    }
  };
  walk(layers);
  return out;
}

/** The layers of the tree (design.md § 9, the 40): each layer, a composition included (it counts for one, its
 *  layers more); the stamps mixed into frames do not count. */
export const countLayers = (doc: Pick<DrawDocument, 'layers'>): number => treeLayers(doc.layers).length;

/** How many levels of compositions a layer holds: 0 for any other layer, 1 for a composition of other layers, 2 for
 *  a composition holding one… (`compose` checks the level's depth plus this one against the profile's depth). */
export function compDepth(l: Layer): number {
  return l.kind === 'comp' ? 1 + Math.max(0, ...l.layers.map(compDepth)) : 0;
}

/** The timelines of the document: the project's (when animated), then each composition's, depth first. */
function treeTimelines(doc: Pick<DrawDocument, 'layers' | 'timeline'>): Timeline[] {
  const comps = treeLayers(doc.layers).flatMap(l => (l.kind === 'comp' ? [l.timeline] : []));
  return doc.timeline ? [doc.timeline, ...comps] : comps;
}

/** Every frame id of the document, in every timeline (unique in the whole document, design.md § 1). */
export const treeFrameIds = (doc: Pick<DrawDocument, 'layers' | 'timeline'>): Id[] =>
  treeTimelines(doc).flatMap(t => t.frames.map(f => f.id));

/** The blobs a layer references (an image's, an animated layer's source and flattened cells, a rich text's picture
 *  and the pictures in its text; a composition's layers'), its stamps aside. */
export function layerBlobs(l: Layer): BlobId[] {
  switch (l.kind) {
    case 'image':
      return [l.asset];
    case 'frames': {
      const cells = Object.values(l.cells).flatMap(c => (c.base.from === 'flat' ? [c.base.asset] : []));
      return l.source ? [l.source.asset, ...cells] : cells;
    }
    case 'rich':
      return [...new Set([...(l.picture ? [l.picture] : []), ...richBlobs(l.doc)])];
    case 'comp':
      return l.layers.flatMap(layerBlobs);
    default:
      return [];
  }
}

/** The blobs the whole document references (its tree and its stamps), each once. */
export function referencedBlobs(doc: DrawDocument): BlobId[] {
  const ids = new Set(doc.layers.flatMap(layerBlobs));
  for (const s of Object.values(doc.stamps)) for (const b of layerBlobs(s.element)) ids.add(b);
  return [...ids];
}

/** The document without the assets nothing references any more (an image deleted, a mix baked, a cell flattened…):
 *  only `referencedBlobs` kept, at any level and in the stamps. The same document when none goes. Run on the whole
 *  document (never on a level's view, which shares the assets of the other levels). */
export function pruneAssets(doc: DrawDocument): DrawDocument {
  const used = new Set(referencedBlobs(doc));
  const ids = Object.keys(doc.assets);
  if (ids.every(id => used.has(id))) return doc;
  return { ...doc, assets: Object.fromEntries(ids.filter(id => used.has(id)).map(id => [id, doc.assets[id]])) };
}

/** The stamps the cells of the tree's animated layers use. */
export function usedStamps(layers: readonly Layer[]): Set<Id> {
  const used = new Set<Id>();
  for (const l of treeLayers(layers))
    if (l.kind === 'frames') for (const c of Object.values(l.cells)) for (const s of c.stamps) used.add(s);
  return used;
}

/** Every layer of the tree through `f`, a composition's layers first (then the composition, its new layers in it,
 *  through `f`). Structural sharing: the same list when nothing changed, only the changed layers and their parents
 *  new. */
export function updateTree(layers: readonly Layer[], f: (l: Layer) => Layer): Layer[] {
  let changed = false;
  const out = layers.map(l => {
    let n = l;
    if (l.kind === 'comp') {
      const inner = updateTree(l.layers, f);
      if (inner !== l.layers) n = { ...l, layers: inner };
    }
    n = f(n);
    if (n !== l) changed = true;
    return n;
  });
  return changed ? out : (layers as Layer[]);
}

/** A composition's plane (canvas pixels) to its parent's plane: its transform around the canvas' centre (a neutral
 *  transform — at the canvas' centre, unturned, scale 1 — gives the identity). */
export const compMatrix = (comp: CompLayer, canvas: CanvasSize): Matrix =>
  multiplyMatrix(layerMatrix(comp.t), compCentring(canvas));
