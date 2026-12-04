// The Points mode's pure part: where the nodes and handles show on the board (through a turned, resized, flipped
// layer), what a press picks, a drag made the model's edit (the node lands under the pointer), a double-click on a
// segment, a shape made a vector at its first edit, the chosen node checked against the document.
import {
  makeVector,
  setLocked,
  toCanvas,
  type DrawDocument,
  type Path,
  type Pt,
  type Transform,
  type VectorLayer,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus, withRects } from '../test/docs';
import {
  applyNodeEdit,
  boardMarks,
  dragEdit,
  insertAt,
  insertedNode,
  nodeMarks,
  nodeOf,
  pickMark,
  pointLayers,
  sameNode,
} from './nodes';

/** A cloud-like path: a corner, a smooth node with handles, a corner; open. */
const path: Path = {
  id: 'p1',
  subpaths: [
    {
      closed: false,
      nodes: [
        { p: { x: -50, y: 0 }, in: null, out: null, kind: 'corner' },
        { p: { x: 0, y: -20 }, in: { x: -20, y: 0 }, out: { x: 20, y: 0 }, kind: 'smooth' },
        { p: { x: 50, y: 0 }, in: null, out: null, kind: 'corner' },
      ],
    },
  ],
  fill: null,
  stroke: { paint: '#000000ff', width: 2, join: 'round', cap: 'round' },
  rule: 'nonzero',
};

function withVector(t: Partial<Transform> = {}, paths: Path[] = [path]): { doc: DrawDocument; v: VectorLayer } {
  const d = blank();
  const v = makeVector(d, paths, { x: 200, y: 150, ...t });
  return { doc: plus(d, v), v };
}

const close = (a: Pt | null, b: Pt) => {
  expect(a!.x).toBeCloseTo(b.x, 6);
  expect(a!.y).toBeCloseTo(b.y, 6);
};

describe('the marks', () => {
  test('every node and its handles, through the layer’s transform', () => {
    const { doc, v } = withVector({ rotation: 90, scaleX: 2, flipY: true });
    const marks = nodeMarks(pointLayers(doc, [v.id]));
    expect(marks).toHaveLength(3);
    expect(marks[1].node).toEqual({ id: v.id, item: 'p1', sub: 0, node: 1 });
    close(marks[1].p, toCanvas(v.t, { x: 0, y: -20 }));
    close(marks[1].out, toCanvas(v.t, { x: 20, y: -20 }));
    close(marks[1].in, toCanvas(v.t, { x: -20, y: -20 }));
    expect(marks[0].in).toBeNull();
  });

  test('a compound vector shows all its paths; a shape its own; hidden, locked or unchosen layers none', () => {
    const { doc, v } = withVector({}, [path, { ...path, id: 'p2' }]);
    expect(nodeMarks(pointLayers(doc, [v.id]))).toHaveLength(6);
    expect(nodeMarks(pointLayers(doc, []))).toHaveLength(0);
    expect(pointLayers(setLocked(doc, v.id, true), [v.id])).toHaveLength(0);
    const rects = withRects(1);
    const [r] = rects.layers;
    expect(nodeMarks(pointLayers(rects, [r.id])).map(m => m.node.item)).toEqual([r.id, r.id, r.id, r.id]);
  });

  test('the pen’s nodes, already on the board', () => {
    const marks = boardMarks(path.subpaths[0].nodes);
    expect(marks[1]).toMatchObject({ p: { x: 0, y: -20 }, in: { x: -20, y: -20 }, out: { x: 20, y: -20 } });
  });
});

describe('a press and a drag', () => {
  test('a press picks the nearest node or handle within the tolerance', () => {
    const { doc, v } = withVector();
    const marks = nodeMarks(pointLayers(doc, [v.id]));
    expect(pickMark(marks, { x: 202, y: 131 }, 5)).toMatchObject({
      part: 'node',
      node: { node: 1 },
      offset: { x: 2, y: 1 },
    });
    expect(pickMark(marks, { x: 221, y: 130 }, 5)).toMatchObject({ part: 'out', node: { node: 1 } });
    expect(pickMark(marks, { x: 300, y: 300 }, 5)).toBeNull();
  });

  test('dragging a node of a turned, flipped layer puts it under the pointer; one edit, the model’s', () => {
    const { doc, v } = withVector({ rotation: 30, scaleX: 1.5, scaleY: 0.5, flipX: true });
    const marks = nodeMarks(pointLayers(doc, [v.id]));
    const press = { x: marks[2].p.x + 3, y: marks[2].p.y - 2 };
    const grab = pickMark(marks, press, 8)!;
    const edit = dragEdit(v, grab, { x: press.x + 40, y: press.y + 10 });
    expect(edit.kind).toBe('move');
    const next = applyNodeEdit(doc, edit);
    const moved = nodeMarks(pointLayers(next, [v.id]))[2];
    close(moved.p, { x: marks[2].p.x + 40, y: marks[2].p.y + 10 });
    expect(next.layers[0].t).toBe(v.t);
  });

  test('dragging a handle keeps the node’s kind: a smooth node’s other handle stays aligned', () => {
    const { doc, v } = withVector();
    const marks = nodeMarks(pointLayers(doc, [v.id]));
    const grab = pickMark(marks, marks[1].out!, 4)!;
    const next = applyNodeEdit(doc, dragEdit(v, grab, { x: 220, y: 110 }));
    const n = nodeMarks(pointLayers(next, [v.id]))[1];
    close(n.out, { x: 220, y: 110 });
    const a = { x: n.out!.x - n.p.x, y: n.out!.y - n.p.y };
    const b = { x: n.in!.x - n.p.x, y: n.in!.y - n.p.y };
    expect(a.x * b.y - a.y * b.x).toBeCloseTo(0, 6);
  });

  test('a shape becomes a vector at its first edit, in one document; its nodes keep their address', () => {
    const doc = withRects(1);
    const [r] = doc.layers;
    const marks = nodeMarks(pointLayers(doc, [r.id]));
    const grab = pickMark(marks, marks[0].p, 2)!;
    const next = applyNodeEdit(doc, dragEdit(r, grab, { x: marks[0].p.x - 10, y: marks[0].p.y }));
    expect(next.layers[0]).toMatchObject({ id: r.id, kind: 'vector', name: r.name });
    expect(nodeOf(next, [r.id], grab.node)).toMatchObject({ p: { x: -60, y: -25 } });
  });
});

describe('a double-click and the chosen node', () => {
  test('on a segment: a node there (the curve kept), then chosen; off it, nothing', () => {
    const { doc, v } = withVector();
    const edit = insertAt(pointLayers(doc, [v.id]), { x: 167.5, y: 140 }, 3);
    expect(edit).toMatchObject({ kind: 'insert', id: v.id, at: { item: 'p1', sub: 0, seg: 0 } });
    const next = applyNodeEdit(doc, edit!);
    expect(nodeMarks(pointLayers(next, [v.id]))).toHaveLength(4);
    expect(nodeOf(next, [v.id], insertedNode(edit!))).toBeTruthy();
    expect(insertAt(pointLayers(doc, [v.id]), { x: 167.5, y: 190 }, 6)).toBeNull();
  });

  test('the chosen node counts while it is in the document and its layer chosen', () => {
    const { doc, v } = withVector();
    const n = { id: v.id, item: 'p1', sub: 0, node: 2 };
    expect(nodeOf(doc, [v.id], n)).toMatchObject({ p: { x: 50, y: 0 } });
    expect(nodeOf(doc, [], n)).toBeNull();
    expect(nodeOf(doc, [v.id], { ...n, node: 3 })).toBeNull();
    expect(sameNode(n, { ...n })).toBe(true);
    expect(sameNode(n, null)).toBe(false);
  });
});
