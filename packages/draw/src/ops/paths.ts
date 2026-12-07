// The points of a vector (the Points tool): a shape becomes a vector on its first node edit (same id, same place;
// its path takes the layer's id, so a node of a shape is addressed before and after), then the node edits of
// geometry/nodes.ts on one of its paths. Deleting a path's last node removes the path, and a vector without paths
// is removed. A locked layer does not change.
import * as Nodes from '../geometry/nodes.js';
import type { NodeRef } from '../geometry/nodes.js';
import { shapePath } from '../geometry/shape-path.js';
import type { DrawDocument, Id, Layer, NodeKind, Path, Pt, VectorLayer } from '../types.js';
import { removeLayers } from './layers.js';
import { layerById, updateLayer } from '../layer-update.js';

/** The paths whose points the Points tool shows: a vector's, a shape's own (its id: the layer's); others none. */
export function layerPaths(l: Layer): Path[] {
  if (l.kind === 'vector') return l.items;
  if (l.kind === 'shape') return [shapePath(l, l.id)];
  return [];
}

/** A shape as a vector, in place; other kinds unchanged. */
export function toVector(doc: DrawDocument, id: Id): DrawDocument {
  return updateLayer(doc, id, l => {
    if (l.kind !== 'shape' || l.locked) return l;
    const { shape: _s, w: _w, h: _h, corner: _c, sides: _n, inner: _i, fill: _f, stroke: _k, kind: _kind, ...b } = l;
    return { ...b, kind: 'vector', items: [shapePath(l, l.id)] } satisfies VectorLayer;
  });
}

/** One path of a layer through `f` (null: the path removed); a shape converted first. */
function editPath(doc: DrawDocument, id: Id, item: Id, f: (p: Path) => Path | null): DrawDocument {
  const l = layerById(doc, id);
  if (!l || l.locked || (l.kind !== 'vector' && l.kind !== 'shape')) return doc;
  const before = l.kind === 'shape' ? shapePath(l, l.id) : l.items.find(p => p.id === item);
  if (!before || before.id !== item) return doc;
  const after = f(before);
  if (after === before) return doc;
  const converted = toVector(doc, id);
  const v = layerById(converted, id);
  if (v?.kind !== 'vector') return doc;
  const items = after ? v.items.map(p => (p.id === item ? after : p)) : v.items.filter(p => p.id !== item);
  return items.length ? updateLayer(converted, id, () => ({ ...v, items })) : removeLayers(converted, [id]);
}

export const moveNode = (doc: DrawDocument, id: Id, r: NodeRef, p: Pt) =>
  editPath(doc, id, r.item, path => Nodes.moveNode(path, r.sub, r.node, p));

/** A handle at the absolute local point `at` (the node's kind keeps its constraint). */
export const moveHandle = (doc: DrawDocument, id: Id, r: NodeRef, which: 'in' | 'out', at: Pt) =>
  editPath(doc, id, r.item, path => Nodes.moveHandle(path, r.sub, r.node, which, at));

export const setNodeKind = (doc: DrawDocument, id: Id, r: NodeRef, kind: NodeKind) =>
  editPath(doc, id, r.item, path => Nodes.setNodeKind(path, r.sub, r.node, kind));

/** A node on segment `seg` (from node seg to the next) of a subpath, at t in (0, 1) (`nearestOnPath` finds both). */
export const insertNode = (doc: DrawDocument, id: Id, at: { item: Id; sub: number; seg: number }, t: number) =>
  editPath(doc, id, at.item, path => Nodes.insertNode(path, at.sub, at.seg, t));

export const deleteNode = (doc: DrawDocument, id: Id, r: NodeRef) =>
  editPath(doc, id, r.item, path => Nodes.deleteNode(path, r.sub, r.node));

export const setClosed = (doc: DrawDocument, id: Id, at: { item: Id; sub: number }, closed: boolean) =>
  editPath(doc, id, at.item, path => Nodes.setClosed(path, at.sub, closed));
