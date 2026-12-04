// The Points mode's geometry, pure (no canvas): the nodes and handles of the chosen layers where the board shows them
// (through each layer's transform: turned, resized, flipped), what a press picks among them, the segment a
// double-click falls on, and a drag made an edit in the layer's local plane — then the model's node operation for
// that edit (`applyNodeEdit`: a shape becomes a vector at its first edit, in the same step). Distances are in
// document px: the caller divides its screen tolerance by the zoom.
import {
  insertNode,
  layerMatrix,
  layerPaths,
  moveHandle,
  moveNode,
  nearestOnPath,
  pathD,
  toCanvas,
  toLocal,
  type DrawDocument,
  type Id,
  type Layer,
  type NodeKind,
  type PathNode,
  type Pt,
} from '@slopesque/draw';
import type { ChosenNode, NodeEdit } from './types';

/** A node as shown: its point and its handles' ends, on the board. */
export interface NodeMark {
  node: ChosenNode;
  kind: NodeKind;
  p: Pt;
  in: Pt | null;
  out: Pt | null;
}

/** What a press took: a node, or one of its handles; `offset`: from the mark to the press. */
export interface NodeGrab {
  node: ChosenNode;
  part: 'node' | 'in' | 'out';
  offset: Pt;
}

const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** The layers whose points show: the chosen ones that are vectors or shapes, shown and unlocked. */
export const pointLayers = (doc: DrawDocument, ids: readonly Id[]): Layer[] =>
  doc.layers.filter(l => ids.includes(l.id) && !l.hidden && !l.locked && layerPaths(l).length > 0);

/** A node's mark through a map from its plane to the board. */
const markOf = (node: ChosenNode, n: PathNode, at: (q: Pt) => Pt): NodeMark => ({
  node,
  kind: n.kind,
  p: at(n.p),
  in: n.in && at(add(n.p, n.in)),
  out: n.out && at(add(n.p, n.out)),
});

/** Every node of these layers, on the board. */
export function nodeMarks(layers: readonly Layer[]): NodeMark[] {
  const marks: NodeMark[] = [];
  for (const l of layers)
    for (const path of layerPaths(l))
      path.subpaths.forEach((s, si) =>
        s.nodes.forEach((n, i) =>
          marks.push(markOf({ id: l.id, item: path.id, sub: si, node: i }, n, q => toCanvas(l.t, q))),
        ),
      );
  return marks;
}

/** Nodes already on the board (the pen's), as marks. */
export const boardMarks = (nodes: readonly PathNode[]): NodeMark[] =>
  nodes.map((n, i) => markOf({ id: '', item: '', sub: 0, node: i }, n, q => q));

/** The paths' outlines on the board (SVG path data), to show the paths the points belong to. */
export const nodeOutlines = (layers: readonly Layer[]): string[] =>
  layers.flatMap(l => layerPaths(l).map(p => pathD(p, layerMatrix(l.t))));

export const sameNode = (a: ChosenNode | null, b: ChosenNode | null) =>
  a === b || (!!a && !!b && a.id === b.id && a.item === b.item && a.sub === b.sub && a.node === b.node);

/** The node or handle nearest to p within `tolerance`; at the same distance a node before its handles. */
export function pickMark(marks: readonly NodeMark[], p: Pt, tolerance: number): NodeGrab | null {
  let best: { grab: NodeGrab; d: number } | null = null;
  for (const m of marks)
    for (const part of ['node', 'in', 'out'] as const) {
      const at = part === 'node' ? m.p : m[part];
      if (!at) continue;
      const d = dist(at, p);
      if (d <= tolerance && (!best || d < best.d)) best = { grab: { node: m.node, part, offset: sub(p, at) }, d };
    }
  return best?.grab ?? null;
}

/** The edit a drag makes: the grabbed node or handle where the pointer is (less the press' offset). */
export function dragEdit(layer: Layer, grab: NodeGrab, p: Pt): NodeEdit {
  const at = toLocal(layer.t, sub(p, grab.offset));
  return grab.part === 'node'
    ? { kind: 'move', node: grab.node, p: at }
    : { kind: 'handle', node: grab.node, which: grab.part, at };
}

/** A node added where a double-click falls on a segment of these layers (within `tolerance`), the curve kept. */
export function insertAt(
  layers: readonly Layer[],
  p: Pt,
  tolerance: number,
): Extract<NodeEdit, { kind: 'insert' }> | null {
  let best: { edit: Extract<NodeEdit, { kind: 'insert' }>; d: number } | null = null;
  for (const l of layers) {
    const local = toLocal(l.t, p);
    for (const path of layerPaths(l)) {
      const hit = nearestOnPath(path, local);
      if (!hit) continue;
      const d = dist(toCanvas(l.t, hit.point), p);
      if (d <= tolerance && (!best || d < best.d))
        best = { edit: { kind: 'insert', id: l.id, at: { item: path.id, sub: hit.sub, seg: hit.seg }, t: hit.t }, d };
    }
  }
  return best?.edit ?? null;
}

/** The node an insertion makes (the one after the segment's start). */
export const insertedNode = (e: Extract<NodeEdit, { kind: 'insert' }>): ChosenNode => ({
  id: e.id,
  item: e.at.item,
  sub: e.at.sub,
  node: e.at.seg + 1,
});

/** The model's operation for an edit (the same document when nothing changes). */
export function applyNodeEdit(doc: DrawDocument, e: NodeEdit): DrawDocument {
  switch (e.kind) {
    case 'move':
      return moveNode(doc, e.node.id, e.node, e.p);
    case 'handle':
      return moveHandle(doc, e.node.id, e.node, e.which, e.at);
    case 'insert':
      return insertNode(doc, e.id, e.at, e.t);
  }
}

/** The chosen node as it is in the document now (null: no longer there, or not a node of these layers). */
export function nodeOf(doc: DrawDocument, ids: readonly Id[], n: ChosenNode | null) {
  if (!n) return null;
  const layer = pointLayers(doc, ids).find(l => l.id === n.id);
  const node = layer && layerPaths(layer).find(p => p.id === n.item)?.subpaths[n.sub]?.nodes[n.node];
  return node ?? null;
}
