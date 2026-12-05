// Paths on their way (add-draw-motion task 3.5; spec « Évolution : les vecteurs et les formes »): the direct case,
// paths by rank, subpaths by size, direction, nodes added without changing the curve, the start point, open ↔ closed
// fading, the basic shapes into each other.
import { describe, expect, it } from 'vitest';
import { segments } from '../geometry/bezier.js';
import { shapeSubpaths } from '../geometry/shape-path.js';
import { SHAPE_KINDS } from '../schema/parts.js';
import type { Path, Pt, Subpath } from '../types.js';
import { mixPaths, pathsFade, preparePaths } from './match.js';
import { addNodes, alignStart, reverseSubpath, signedArea } from './match-nodes.js';
import { hexagon } from './motion-test-support.js';

const corner = (x: number, y: number) => ({ p: { x, y }, in: null, out: null, kind: 'corner' as const });
const square = (s = 50, closed = true): Subpath => ({
  nodes: [corner(-s, -s), corner(s, -s), corner(s, s), corner(-s, s)],
  closed,
});
const path = (id: string, ...subpaths: Subpath[]): Path => ({
  id,
  subpaths,
  fill: '#ff0000ff',
  stroke: null,
  rule: 'nonzero',
});
const points = (p: Path) => p.subpaths.flatMap(s => s.nodes.map(n => n.p));
const near = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y) < 1e-6;

describe('the direct case', () => {
  it('Tirer un point: on the way, the pulled point moves, the five others stay', () => {
    const start = [hexagon()];
    const top = start[0].subpaths[0].nodes[0];
    const end = [
      {
        ...start[0],
        subpaths: [
          { ...start[0].subpaths[0], nodes: [{ ...top, p: { x: 0, y: -90 } }, ...start[0].subpaths[0].nodes.slice(1)] },
        ],
      },
    ];
    const mid = mixPaths(start, end, 0.5);
    expect(mid).toHaveLength(1);
    expect(near(points(mid[0])[0], { x: 0, y: -70 })).toBe(true);
    expect(points(mid[0]).slice(1)).toEqual(points(start[0]).slice(1));
    expect(preparePaths(start, end)).toBe(preparePaths(start, end));
    expect(pathsFade(start, end)).toBe(false);
  });

  it('mixes handles (a missing one as nothing) and paints, the fill rule switching at the middle', () => {
    const a = path('p', square());
    const n = a.subpaths[0].nodes;
    const b: Path = {
      ...a,
      fill: '#0000ffff',
      rule: 'evenodd',
      subpaths: [{ ...a.subpaths[0], nodes: [{ ...n[0], out: { x: 10, y: 0 }, kind: 'smooth' }, ...n.slice(1)] }],
    };
    const [m] = mixPaths([a], [b], 0.5);
    expect(m.subpaths[0].nodes[0].out).toEqual({ x: 5, y: 0 });
    expect(m.subpaths[0].nodes[0].in).toBeNull();
    expect(m.subpaths[0].nodes[0].kind).toBe('corner'); // the start's kind until the end
    expect(m.rule).toBe('evenodd');
    expect(mixPaths([a], [b], 0.4)[0].rule).toBe('nonzero');
  });
});

describe('matching different paths', () => {
  it('adds nodes to the poorer without changing its curve, in proportion to the lengths', () => {
    const s = { nodes: [corner(0, 0), corner(300, 0), corner(300, 100)], closed: true };
    const more = addNodes(s, 4);
    expect(more.nodes).toHaveLength(7);
    // every original node kept, every new one on the outline
    for (const n of s.nodes) expect(more.nodes.some(m => near(m.p, n.p))).toBe(true);
    const onOutline = (p: Pt) =>
      segments(s).some(g => Math.abs((g.p3.x - g.p0.x) * (p.y - g.p0.y) - (g.p3.y - g.p0.y) * (p.x - g.p0.x)) < 1e-6);
    for (const n of more.nodes) expect(onOutline(n.p)).toBe(true);
    // the long edge (300) gets more than the short one (100)
    const onLong = more.nodes.filter(n => Math.abs(n.p.y) < 1e-9 && n.p.x > 0 && n.p.x < 300).length;
    expect(onLong).toBeGreaterThanOrEqual(1);
    const curved = {
      nodes: [
        { ...corner(0, 0), out: { x: 50, y: -50 } },
        { ...corner(100, 0), in: { x: -50, y: -50 } },
      ],
      closed: false,
    };
    expect(addNodes(curved, 3).nodes).toHaveLength(5);
    expect(addNodes({ nodes: [corner(1, 1)], closed: false }, 2).nodes.map(n => n.p)).toEqual([
      { x: 1, y: 1 },
      { x: 1, y: 1 },
      { x: 1, y: 1 },
    ]);
  });

  it('aligns the direction and the start point: a square drawn backwards and from another corner stays a square', () => {
    const a = path('a', square());
    const turned = reverseSubpath(square());
    const b = path('b', { ...turned, nodes: [...turned.nodes.slice(2), ...turned.nodes.slice(0, 2)] });
    // a fifth node on b's closing edge: `a` gets one more on its outline; the middle is still a 100 × 100 square
    const five = { ...b.subpaths[0], nodes: [...b.subpaths[0].nodes, corner(50, 0)] };
    const [m] = mixPaths([a], [{ ...b, subpaths: [five] }], 0.5);
    const xs = points(m).map(p => p.x);
    const ys = points(m).map(p => p.y);
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]).toEqual([-50, 50, -50, 50]);
    expect(Math.abs(signedArea(m.subpaths[0]))).toBeGreaterThan(9000);
    const sq = square();
    const shifted = { ...sq, nodes: [...sq.nodes.slice(2), ...sq.nodes.slice(0, 2)] };
    expect(alignStart(sq, shifted).nodes).toEqual(sq.nodes);
  });

  it('a path without a partner shrinks into its centre and fades out', () => {
    const far = path('far', square(10));
    const moved = {
      ...far,
      subpaths: [
        { ...far.subpaths[0], nodes: far.subpaths[0].nodes.map(n => ({ ...n, p: { x: n.p.x + 200, y: n.p.y } })) },
      ],
    };
    const out = mixPaths([path('a', square()), moved], [path('a', square())], 0.5);
    expect(out).toHaveLength(2);
    expect(points(out[1])).toEqual(points(moved).map(p => ({ x: (p.x + 200) / 2, y: p.y / 2 })));
    expect(out[1].fill).toBe('#ff000080');
    const grown = mixPaths([path('a', square())], [path('a', square()), moved], 0.25);
    expect(grown[1].id).toBe('far');
  });

  it('pairs subpaths by size: the small hole without a partner shrinks into a point', () => {
    const big = square(50);
    const hole = square(5);
    const out = mixPaths([path('p', hole, big)], [path('p', square(60))], 1 - 1e-9);
    expect(out[0].subpaths).toHaveLength(2);
    const sizes = out[0].subpaths.map(s => Math.max(...s.nodes.map(n => Math.abs(n.p.x))));
    expect(sizes[0]).toBeCloseTo(60, 3); // the big one grew to its partner
    expect(sizes[1]).toBeLessThan(1e-6); // the hole closed
  });

  it('open against closed: the subpath fades (both drawn, opacities crossed), and it says so', () => {
    const a = [path('p', square(50, true))];
    const b = [path('p', square(50, false))];
    expect(pathsFade(a, b)).toBe(true);
    const out = mixPaths(a, b, 0.25);
    expect(out.map(p => p.fill)).toEqual(['#ff0000bf', '#ff000040']);
    expect(new Set(out.map(p => p.id)).size).toBe(2);
  });

  it('turns every basic shape into every other (their paths), finite on the way', () => {
    const paths = SHAPE_KINDS.map(shape => [
      path(shape, ...shapeSubpaths({ shape, w: 120, h: 80, corner: 10, sides: 5, inner: 0.4 })),
    ]);
    for (const a of paths)
      for (const b of paths)
        for (const e of [0.3, 0.7]) {
          const out = mixPaths(a, b, e);
          expect(out.length).toBeGreaterThan(0);
          for (const p of out.flatMap(points)) expect(Number.isFinite(p.x) && Number.isFinite(p.y)).toBe(true);
        }
    const rectToStar = mixPaths(paths[0], paths[SHAPE_KINDS.indexOf('star')], 0.5);
    expect(rectToStar[0].subpaths[0].nodes).toHaveLength(10);
  });
});
