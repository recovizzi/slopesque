// « Combiner » by paper-core (it runs in Node: its booleans need no canvas): our paths ↔ paper's on simple shapes —
// two squares united, subtracted, intersected, excluded; a circle there and back keeping its points and its kinds;
// a node's kind read from its handles; a stroked line has no area; the model's plan and result around it.
import {
  applyBoolean,
  FULL_PROFILE,
  IDENTITY_MATRIX,
  makeShape,
  pathBounds,
  planMix,
  shapePath,
  type BooleanInput,
  type Path,
  type PathNode,
} from '@slopesque/draw';
import { beforeAll, describe, expect, test } from 'vitest';
import { plus, blank } from '../test/docs';
import { combine, combineWith, fromPaper, kindOf, loadPaper, toPaper } from './boolean';

type Paper = Awaited<ReturnType<typeof loadPaper>>;
let P: Paper;
beforeAll(async () => {
  P = await loadPaper();
});

const corner = (x: number, y: number): PathNode => ({ p: { x, y }, in: null, out: null, kind: 'corner' });
const square = (x: number, y: number, side: number, id = `sq${x}`): Path => ({
  id,
  subpaths: [
    { closed: true, nodes: [corner(x, y), corner(x + side, y), corner(x + side, y + side), corner(x, y + side)] },
  ],
  fill: '#ff0000ff',
  stroke: null,
  rule: 'nonzero',
});
const inputs = (...paths: Path[]): BooleanInput[] => paths.map((p, i) => ({ id: `l${i}`, paths: [p] }));
/** An item's area (a path's or a compound path's). */
const area = (item: paper.PathItem | null) => Math.abs((item as paper.CompoundPath | null)?.area ?? 0);
const boxOf = (r: Pick<Path, 'subpaths' | 'rule'>) =>
  pathBounds({ id: 'r', fill: null, stroke: null, ...r }, IDENTITY_MATRIX);
/** The area of a result, measured by paper.js. */
const areaOf = (r: Pick<Path, 'subpaths' | 'rule'>) =>
  area(toPaper(P, { id: 'r', fill: '#000000ff', stroke: null, ...r }));

describe('two squares, 10 px, overlapping by a 5 px square', () => {
  const a = square(0, 0, 10);
  const b = square(5, 5, 10);

  test('united: one outline, their box, 175 px²', () => {
    const r = combineWith(P, 'union', inputs(a, b));
    expect(r.subpaths).toHaveLength(1);
    expect(boxOf(r)).toEqual({ x: 0, y: 0, w: 15, h: 15 });
    expect(areaOf(r)).toBeCloseTo(175);
    expect(r.subpaths[0].nodes.every(n => n.kind === 'corner' && !n.in && !n.out)).toBe(true);
  });

  test('subtracted: the top takes its part from the bottom', () => {
    const r = combineWith(P, 'subtract', inputs(a, b));
    expect(boxOf(r)).toEqual({ x: 0, y: 0, w: 10, h: 10 });
    expect(areaOf(r)).toBeCloseTo(75);
  });

  test('intersected: the 5 px square they share', () => {
    const r = combineWith(P, 'intersect', inputs(a, b));
    expect(boxOf(r)).toEqual({ x: 5, y: 5, w: 5, h: 5 });
    expect(areaOf(r)).toBeCloseTo(25);
  });

  test('excluded: both but what they share, in two outlines', () => {
    const r = combineWith(P, 'exclude', inputs(a, b));
    expect(r.subpaths).toHaveLength(2);
    expect(areaOf(r)).toBeCloseTo(150);
  });

  test('apart, intersected: nothing; one source: itself', () => {
    expect(combineWith(P, 'intersect', inputs(a, square(50, 50, 10))).subpaths).toEqual([]);
    expect(areaOf(combineWith(P, 'union', inputs(a)))).toBeCloseTo(100);
  });
});

test('a circle there and back keeps its points, its handles and its kinds', () => {
  const doc = blank();
  const ellipse = makeShape(doc, { shape: 'ellipse', w: 40, h: 40, strokeWidth: 0 }, { x: 0, y: 0 });
  const path = shapePath(ellipse, 'c');
  const item = toPaper(P, path);
  expect(item).not.toBeNull();
  const back = fromPaper(item!);
  const before = path.subpaths[0].nodes;
  const after = back.subpaths[0].nodes;
  expect(after).toHaveLength(before.length);
  after.forEach((n, i) => {
    expect(n.p.x).toBeCloseTo(before[i].p.x, 2);
    expect(n.p.y).toBeCloseTo(before[i].p.y, 2);
    expect(n.in?.x ?? 0).toBeCloseTo(before[i].in?.x ?? 0, 2);
    expect(n.out?.y ?? 0).toBeCloseTo(before[i].out?.y ?? 0, 2);
    expect(n.kind).toBe('symmetric');
  });
  P.project.clear();
});

test('a node’s kind from its handles', () => {
  expect(kindOf(null, { x: 1, y: 0 })).toBe('corner');
  expect(kindOf({ x: -2, y: 0 }, { x: 2, y: 0 })).toBe('symmetric');
  expect(kindOf({ x: -1, y: 0 }, { x: 3, y: 0 })).toBe('smooth');
  expect(kindOf({ x: -1, y: 0 }, { x: 0, y: 1 })).toBe('corner');
  expect(kindOf({ x: 1, y: 0 }, { x: 2, y: 0 })).toBe('corner');
});

test('a stroked line has no area; a filled open path is closed by its fill', () => {
  const line: Path = {
    ...square(0, 0, 10),
    fill: null,
    subpaths: [{ closed: false, nodes: [corner(0, 0), corner(9, 9)] }],
  };
  expect(toPaper(P, line)).toBeNull();
  const open = { ...square(0, 0, 10), subpaths: [{ ...square(0, 0, 10).subpaths[0], closed: false }] };
  expect(area(toPaper(P, open))).toBeCloseTo(100);
  P.project.clear();
});

test('the model plans it, paper.js combines, the model puts it in place in the top layer’s colours', async () => {
  let doc = blank();
  const below = makeShape(doc, { shape: 'rect', w: 100, h: 100, strokeWidth: 0 }, { x: 100, y: 100 });
  doc = plus(doc, below);
  const above = {
    ...makeShape(doc, { shape: 'rect', w: 100, h: 100, strokeWidth: 0 }, { x: 150, y: 150 }),
    fill: '#00ff00ff',
  };
  doc = plus(doc, above);
  const plan = planMix(doc, [below.id, above.id], FULL_PROFILE, { op: 'union' });
  expect(plan.kind).toBe('boolean');
  if (plan.kind !== 'boolean') return;
  const r = applyBoolean(doc, [below.id, above.id], await combine(plan.op, plan.inputs));
  expect(r.doc.layers).toHaveLength(1);
  const layer = r.doc.layers[0];
  expect(layer.kind === 'vector' && layer.items[0].fill).toBe('#00ff00ff');
  // the union's box on the board: (50, 50) → (200, 200), the layer centred on it
  expect(layer.t.x).toBeCloseTo(125);
  expect(layer.t.y).toBeCloseTo(125);
});
