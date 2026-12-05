import { describe, expect, it } from 'vitest';
import { makeShape } from '../layers.js';
import { blank } from '../test-support.js';
import type { Path, PathNode, ShapeKind } from '../types.js';
import { cubicAt, nearestOnPath, pathBounds, pathD, segments, splitCubic } from './bezier.js';
import { IDENTITY_MATRIX, layerMatrix, transformAt } from './matrix.js';
import { deleteNode, insertNode, moveHandle, moveNode, setClosed, setNodeKind } from './nodes.js';
import { arrowHeadLength, polygonPoints, shapePath, shapeSubpaths } from './shape-path.js';

const shape = (s: ShapeKind, w = 100, h = 60, more: { corner?: number; sides?: number } = {}) =>
  makeShape(blank(), { shape: s, w, h, strokeWidth: 2, ...more }, { x: 0, y: 0 });
const box = (p: Path) => pathBounds(p, IDENTITY_MATRIX)!;
const node = (x: number, y: number, o: Partial<PathNode> = {}): PathNode => ({
  p: { x, y },
  in: null,
  out: null,
  kind: 'corner',
  ...o,
});
const path = (nodes: PathNode[], closed = false): Path => ({
  id: 'p',
  subpaths: [{ nodes, closed }],
  fill: null,
  stroke: null,
  rule: 'nonzero',
});

describe('shapes as paths', () => {
  it('fills each shape’s w × h box exactly', () => {
    for (const s of ['rect', 'ellipse', 'triangle', 'polygon', 'star', 'heart', 'bubble'] as const) {
      const b = box(shapePath(shape(s)));
      expect([b.x, b.y, b.w, b.h].map(v => Math.round(v * 1000) / 1000)).toEqual([-50, -30, 100, 60]);
    }
    expect(shapeSubpaths(shape('polygon', 100, 60, { sides: 7 }))[0].nodes).toHaveLength(7);
    expect(shapeSubpaths(shape('star', 100, 60, { sides: 5 }))[0].nodes).toHaveLength(10);
    const top = polygonPoints(4, null)[0];
    expect(top.x).toBeCloseTo(0);
    expect(top.y).toBe(-1);
  });

  it('draws the triangle, the heart and the bubble as closed paths with their node kinds', () => {
    const tri = shapeSubpaths(shape('triangle'))[0];
    expect(tri.closed).toBe(true);
    expect(tri.nodes.map(n => [n.p.x, n.p.y])).toEqual([
      [0, -30],
      [50, 30],
      [-50, 30],
    ]);
    const heart = shapeSubpaths(shape('heart', 80, 70))[0];
    expect(heart.closed).toBe(true);
    expect(heart.nodes).toHaveLength(6);
    expect(heart.nodes.filter(n => n.kind === 'smooth' && n.in && n.out)).toHaveLength(4);
    expect(heart.nodes[0].p).toEqual({ x: 0, y: 35 });
    // symmetric about the vertical axis
    const xs = heart.nodes.map(n => n.p.x).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(-xs[xs.length - 1]);
    const sharp = shapeSubpaths(shape('bubble', 100, 100, { corner: 0 }))[0];
    expect(sharp.nodes).toHaveLength(7);
    const tail = sharp.nodes.reduce((a, n) => (n.p.y > a.p.y ? n : a));
    expect(tail.p.y).toBe(50);
    expect(tail.p.x).toBeLessThan(-30);
    const round = shapeSubpaths(shape('bubble', 100, 100, { corner: 15 }))[0];
    expect(round.nodes).toHaveLength(11);
    expect(box(shapePath(shape('bubble', 100, 100, { corner: 999 })))).toMatchObject({ w: 100, h: 100 });
  });

  it('rounds a rectangle’s corners with arcs, merging the nodes of a side of zero length', () => {
    const r = shapeSubpaths(shape('rect', 100, 60, { corner: 10 }))[0];
    expect(r.nodes).toHaveLength(8);
    expect(r.closed).toBe(true);
    const pill = shapeSubpaths(shape('rect', 100, 60, { corner: 999 }))[0];
    expect(pill.nodes).toHaveLength(6);
    expect(box(shapePath({ ...shape('rect', 100, 60), corner: 999 }))).toMatchObject({ w: 100, h: 60 });
    const circle = shapeSubpaths(shape('rect', 60, 60, { corner: 30 }))[0];
    expect(circle.nodes).toHaveLength(4);
    expect(circle.nodes.every(n => n.kind === 'smooth' && n.in && n.out)).toBe(true);
  });

  it('lays a line and an arrow on the x axis; the arrow’s head is h wide', () => {
    const line = shapeSubpaths(shape('line', 100, 0));
    expect(line).toEqual([{ nodes: [node(-50, 0), node(50, 0)], closed: false }]);
    const arrow = shapeSubpaths(shape('arrow', 120, 20));
    expect(arrow).toHaveLength(2);
    expect(arrow[1].nodes.map(n => n.p)).toEqual([
      { x: 60 - 16, y: -10 },
      { x: 60, y: 0 },
      { x: 60 - 16, y: 10 },
    ]);
    expect(arrowHeadLength(30, 100)).toBe(10);
  });

  it('writes SVG path data: lines, curves, closing', () => {
    const tri = path([node(0, 0), node(10, 0), node(10, 10)], true);
    expect(pathD(tri, IDENTITY_MATRIX)).toBe('M0 0 L10 0 L10 10 Z');
    expect(
      pathD(path([node(0, 0, { out: { x: 5, y: 0 } }), node(10, 10, { in: { x: 0, y: -5 } })]), IDENTITY_MATRIX),
    ).toBe('M0 0 C5 0 10 5 10 10');
    expect(pathD(tri, layerMatrix({ ...transformAt(1, 2), scaleX: 2 }))).toBe('M1 2 L21 2 L21 12 Z');
    expect(pathD(shapePath(shape('ellipse')), IDENTITY_MATRIX)).toMatch(/^M0 -30 C.* Z$/);
  });
});

describe('Bézier segments', () => {
  const curve = path([
    node(0, 0, { out: { x: 30, y: -40 }, kind: 'smooth' }),
    node(100, 0, { in: { x: -30, y: -40 } }),
  ]);

  it('lists segments with the closing one, splits at t without changing the curve', () => {
    expect(segments(path([node(0, 0), node(1, 0), node(1, 1)], true).subpaths[0])).toHaveLength(3);
    expect(segments(path([node(0, 0)], true).subpaths[0])).toHaveLength(0);
    const s = segments(curve.subpaths[0])[0];
    const { first, second, point } = splitCubic(s, 0.3);
    expect(point.x).toBeCloseTo(cubicAt(s, 0.3).x);
    expect(point.y).toBeCloseTo(cubicAt(s, 0.3).y);
    const p = cubicAt({ ...first, line: false }, 0.5);
    const q = cubicAt(s, 0.15);
    expect(p.x).toBeCloseTo(q.x);
    expect(cubicAt({ ...second, line: false }, 1)).toEqual(s.p3);
  });

  it('finds the nearest point of a path', () => {
    const hit = nearestOnPath(curve, { x: 50, y: -100 })!;
    expect(hit.seg).toBe(0);
    expect(hit.t).toBeCloseTo(0.5, 2);
    expect(hit.point.y).toBeCloseTo(-30);
    expect(nearestOnPath(path([node(0, 0)]), { x: 0, y: 0 })).toBeNull();
  });

  it('edits nodes: handles follow their point; smooth keeps them aligned, symmetric mirrored, corner free', () => {
    const p = path([node(0, 0, { in: { x: -10, y: 0 }, out: { x: 20, y: 0 }, kind: 'smooth' }), node(100, 0)]);
    expect(moveNode(p, 0, 0, { x: 5, y: 5 }).subpaths[0].nodes[0]).toMatchObject({
      p: { x: 5, y: 5 },
      out: { x: 20, y: 0 },
    });
    const s = moveHandle(p, 0, 0, 'out', { x: 0, y: 30 }).subpaths[0].nodes[0];
    expect(s.out).toEqual({ x: 0, y: 30 });
    expect(s.in!.x).toBeCloseTo(0);
    expect(s.in!.y).toBeCloseTo(-10);
    const sym = setNodeKind(p, 0, 0, 'symmetric');
    expect(sym.subpaths[0].nodes[0]).toMatchObject({ kind: 'symmetric', in: { x: -20, y: -0 } });
    const c = moveHandle(setNodeKind(p, 0, 0, 'corner'), 0, 0, 'out', { x: 0, y: 30 }).subpaths[0].nodes[0];
    expect(c.in).toEqual({ x: -10, y: 0 });
    expect(moveNode(p, 0, 0, { x: 0, y: 0 })).toBe(p);
    expect(moveNode(p, 3, 0, { x: 1, y: 0 })).toBe(p);
  });

  it('gives handles to a node without any when it becomes smooth', () => {
    const p = path([node(0, 0), node(30, 0), node(60, 30)]);
    const n = setNodeKind(p, 0, 1, 'smooth').subpaths[0].nodes[1];
    expect(n.kind).toBe('smooth');
    expect(n.out!.x).toBeGreaterThan(0);
    expect(n.in!.x).toBeLessThan(0);
    expect(n.in!.x / n.in!.y).toBeCloseTo(n.out!.x / n.out!.y);
  });

  it('inserts a node on a curve (same shape) or a line, deletes nodes down to nothing, opens and closes', () => {
    const p = path([node(0, 0, { out: { x: 30, y: -40 } }), node(100, 0, { in: { x: -30, y: -40 } })]);
    const before = cubicAt(segments(p.subpaths[0])[0], 0.75);
    const ins = insertNode(p, 0, 0, 0.5);
    expect(ins.subpaths[0].nodes).toHaveLength(3);
    const after = cubicAt(segments(ins.subpaths[0])[1], 0.5);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
    const line = insertNode(path([node(0, 0), node(10, 0)]), 0, 0, 0.25);
    expect(line.subpaths[0].nodes[1]).toEqual(node(2.5, 0));
    expect(insertNode(p, 0, 1, 0.5)).toBe(p);
    const closed = insertNode(path([node(0, 0), node(10, 0), node(10, 10)], true), 0, 2, 0.5);
    expect(closed.subpaths[0].nodes[3].p).toEqual({ x: 5, y: 5 });
    const tri = path([node(0, 0), node(10, 0), node(10, 10)], true);
    const two = deleteNode(tri, 0, 2)!;
    expect(two.subpaths[0]).toMatchObject({ closed: false });
    expect(deleteNode(two, 0, 0)).toBeNull();
    expect(setClosed(two, 0, true).subpaths[0].closed).toBe(true);
    expect(setClosed(tri, 0, true)).toBe(tri);
  });
});
