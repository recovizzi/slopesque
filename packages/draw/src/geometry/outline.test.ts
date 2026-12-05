import { describe, expect, it } from 'vitest';
import { cubicAt, pathBounds, segments } from './bezier.js';
import { IDENTITY_MATRIX } from './matrix.js';
import {
  inkOutlineD,
  inkPolygon,
  inkStrokePath,
  maskOutline,
  outlinePolygon,
  polygonHit,
  smoothClosed,
  inkOptions,
  shiftInkStroke,
} from './outline.js';
import type { InkStroke } from '../types.js';

const line = (n = 20, dx = 0, dy = 0) =>
  Array.from({ length: n }, (_, i) => [i * 5 + dx, Math.sin(i / 3) * 10 + dy]).flat();
const stroke = (pts: number[], size = 12): InkStroke => ({
  id: 's1',
  pts,
  size,
  colour: '#ff0000ff',
  smoothing: 0.5,
  thinning: 0.55,
});

describe('the smooth closed curve of a polygon', () => {
  it('puts a symmetric node in the middle of each side, its handles 2/3 towards the corners', () => {
    const sub = smoothClosed([
      { x: 0, y: 0 },
      { x: 30, y: 0 },
      { x: 30, y: 30 },
    ]);
    expect(sub?.closed).toBe(true);
    expect(sub?.nodes.map(n => n.p)).toEqual([
      { x: 15, y: 0 },
      { x: 30, y: 15 },
      { x: 15, y: 15 },
    ]);
    const n = sub?.nodes[0];
    expect(n?.kind).toBe('symmetric');
    expect(n?.in).toEqual({ x: -10, y: 0 });
    expect(n?.out).toEqual({ x: 10, y: 0 });
  });

  it('passes through the polygon corner region as the quadratic recipe does', () => {
    const sub = smoothClosed([
      { x: 0, y: 0 },
      { x: 40, y: 0 },
      { x: 40, y: 40 },
      { x: 0, y: 40 },
    ]);
    // the quadratic from (20, 0) to (40, 20) controlled by (40, 0): at t = 0.5, (35, 5)
    const s = sub && segments(sub)[0];
    expect(s && cubicAt(s, 0.5)).toEqual({ x: 35, y: 5 });
  });

  it('needs three corners', () => {
    expect(smoothClosed([{ x: 0, y: 0 }])).toBeNull();
  });
});

describe('an ink stroke outline', () => {
  it('is a polygon around the points, from perfect-freehand with the brush options', () => {
    const poly = inkPolygon(stroke(line()));
    expect(poly.length).toBeGreaterThan(10);
    const xs = poly.map(p => p.x);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(95);
    expect(inkOptions({ pts: [0, 0, 100, 0], size: 10, smoothing: 1, thinning: 0.5 }, false)).toMatchObject({
      streamline: 0.8,
      last: false,
      start: { taper: 12, cap: true },
      end: { taper: 16, cap: true },
    });
  });

  it('moves with its points', () => {
    const a = inkPolygon(stroke(line()));
    const b = inkPolygon(stroke(line(20, 100, -50)));
    expect(b.length).toBe(a.length);
    b.forEach((p, i) => {
      expect(p.x).toBeCloseTo(a[i].x + 100, 6);
      expect(p.y).toBeCloseTo(a[i].y - 50, 6);
    });
  });

  it('moves its known outline with its points: the same as computing it again', () => {
    const s = stroke(line());
    inkStrokePath(s);
    const moved = shiftInkStroke(s, 30, -7);
    expect(moved.pts.slice(0, 2)).toEqual([30, -7]);
    const fresh = inkStrokePath({ ...moved, pts: [...moved.pts] });
    const kept = inkStrokePath(moved);
    expect(kept).not.toBe(fresh);
    kept.subpaths[0].nodes.forEach((n, i) => {
      expect(n.p.x).toBeCloseTo(fresh.subpaths[0].nodes[i].p.x, 6);
      expect(n.p.y).toBeCloseTo(fresh.subpaths[0].nodes[i].p.y, 6);
    });
  });

  it('is one filled path of the stroke colour, kept per stroke object, and its d is that path', () => {
    const s = stroke(line());
    const p = inkStrokePath(s);
    expect(inkStrokePath(s)).toBe(p);
    expect(p).toMatchObject({ id: 's1', fill: '#ff0000ff', stroke: null, rule: 'nonzero' });
    expect(p.subpaths).toHaveLength(1);
    const d = inkOutlineD(s);
    expect(d.startsWith('M')).toBe(true);
    expect(d.endsWith('Z')).toBe(true);
    expect(inkOutlineD(s, [2, 0, 0, 2, 0, 0])).not.toBe(d);
  });

  it('draws a round dot for one point (no taper), nothing for none or non-finite points', () => {
    const dot = inkPolygon(stroke([5, 5], 12));
    const xs = dot.map(p => p.x);
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(5);
    expect(inkOptions(stroke([0, 0, 3, 4]), true)).toMatchObject({ start: { taper: 2 }, end: { taper: 2.5 } });
    expect(outlinePolygon([], { size: 4 })).toEqual([]);
    expect(outlinePolygon([NaN, 1, Infinity, 2], { size: 4 })).toEqual([]);
    expect(inkOutlineD(stroke([]))).toBe('');
    expect(inkStrokePath(stroke([])).subpaths).toEqual([]);
  });

  it('has bounds within the points padded by half its size', () => {
    const s = stroke(line(), 12);
    const r = pathBounds(inkStrokePath(s), IDENTITY_MATRIX);
    expect(r).not.toBeNull();
    if (!r) return;
    expect(r.x).toBeGreaterThanOrEqual(-6.01);
    expect(r.x + r.w).toBeLessThanOrEqual(95 + 6.01);
  });
});

describe('a mask stroke outline', () => {
  it('is round and even, its soft edge from its hardness', () => {
    const hard = maskOutline({ pts: line(), size: 20, hardness: 1 });
    expect(hard.feather).toBe(0);
    expect(hard.d).toMatch(/^M.*Z$/);
    expect(maskOutline({ pts: line(), size: 20, hardness: 0 }).feather).toBe(10);
    expect(maskOutline({ pts: line(), size: 20, hardness: 0.5 }).feather).toBe(5);
    const ys = hard.polygon.map(p => p.y);
    // even: about the size across, wherever along the stroke
    expect(Math.max(...ys) - Math.min(...ys)).toBeGreaterThan(30);
  });
});

describe('hitting a polygon', () => {
  const square = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
    { x: 0, y: 10 },
  ];
  it('says inside, outside, and near within a tolerance', () => {
    expect(polygonHit(square, { x: 5, y: 5 })).toBe(true);
    expect(polygonHit(square, { x: 12, y: 5 })).toBe(false);
    expect(polygonHit(square, { x: 12, y: 5 }, 2.5)).toBe(true);
    expect(polygonHit([], { x: 0, y: 0 }, 5)).toBe(false);
  });
});
