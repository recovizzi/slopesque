import { describe, expect, it } from 'vitest';
import { applyMatrix } from '../geometry/matrix.js';
import type { Subpath } from '../types.js';
import { numberList, parsePathData } from './read-path.js';
import { ellipseSubpath, matrixScale, parseTransform, polySubpath, rectSubpath } from './read-shapes.js';
import { transformSubpaths } from '../geometry/matrix.js';
import { fadeColour, svgColour, svgOpacity, svgPaint } from './read-paint.js';

const points = (s: Subpath) => s.nodes.map(n => [+n.p.x.toFixed(3), +n.p.y.toFixed(3)]);
const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThan(1e-6);

describe('path data', () => {
  it('reads absolute and relative lines, H and V, and closes on the first node', () => {
    const [s] = parsePathData('M10 10 L20 10 l0 10 H10 v-10 z');
    expect(s!.closed).toBe(true);
    expect(points(s!)).toEqual([
      [10, 10],
      [20, 10],
      [20, 20],
      [10, 20],
    ]);
  });
  it('repeated pairs after a move are lines; numbers glued by their signs and dots', () => {
    const [s] = parsePathData('m0,0 10-5.5.5 1');
    expect(points(s!)).toEqual([
      [0, 0],
      [10, -5.5],
      [10.5, -4.5],
    ]);
    expect(s!.closed).toBe(false);
  });
  it('a cubic keeps its handles relative to its points; S reflects the previous one', () => {
    const [s] = parsePathData('M0 0 C0 10 20 10 20 0 S40 -10 40 0');
    const [a, b, c] = s!.nodes;
    expect(a!.out).toEqual({ x: 0, y: 10 });
    expect(b!.in).toEqual({ x: 0, y: 10 });
    expect(b!.out).toEqual({ x: 0, y: -10 });
    expect(b!.kind).toBe('smooth');
    expect(c!.in).toEqual({ x: 0, y: -10 });
  });
  it('a quadratic becomes the same curve as a cubic (its handles at two thirds)', () => {
    const [s] = parsePathData('M0 0 Q15 30 30 0');
    near(s!.nodes[0]!.out!.y, 20);
    near(s!.nodes[1]!.in!.y, 20);
    near(s!.nodes[0]!.out!.x, 10);
  });
  it('an arc: quarter turns of cubics ending on its point; flags without separators', () => {
    const [s] = parsePathData('M0 10 a10 10 0 1110 10');
    const last = s!.nodes.at(-1)!;
    near(last.p.x, 10);
    near(last.p.y, 20);
    expect(s!.nodes.length).toBe(4); // three quarters of a circle
    const [half] = parsePathData('M0 0 A5 5 0 0 1 10 0');
    expect(half!.nodes.length).toBe(3);
    near(half!.nodes[1]!.p.y, -5); // the sweep goes up first (y down)
  });
  it('stops at an error, keeping what came before', () => {
    const subs = parsePathData('M0 0 L10 10 L oops 20');
    expect(points(subs[0]!)).toEqual([
      [0, 0],
      [10, 10],
    ]);
    expect(parsePathData('nonsense')).toEqual([]);
  });
  it('a lone move is no subpath; a new move after Z starts another', () => {
    expect(parsePathData('M5 5')).toEqual([]);
    expect(parsePathData('M0 0 L1 0 L1 1 Z M5 5 L6 6').length).toBe(2);
  });
});

describe('basic shapes', () => {
  it('a rectangle: four corners, or eight nodes with rounded corners (one radius is both)', () => {
    expect(points(rectSubpath(1, 2, 10, 20, null, null))).toEqual([
      [1, 2],
      [11, 2],
      [11, 22],
      [1, 22],
    ]);
    const r = rectSubpath(0, 0, 10, 10, 20, null);
    expect(r.nodes.length).toBe(8);
    expect(r.nodes[0]!.p).toEqual({ x: 5, y: 0 }); // the radius at most half the side
  });
  it('an ellipse: four smooth nodes around its centre', () => {
    const e = ellipseSubpath(10, 10, 5, 3);
    expect(points(e)).toEqual([
      [15, 10],
      [10, 13],
      [5, 10],
      [10, 7],
    ]);
    expect(e.nodes.every(n => n.kind === 'smooth')).toBe(true);
  });
  it('polylines and polygons from their points; under two points, none', () => {
    expect(polySubpath('0,0 10,0 10,10', true)!.closed).toBe(true);
    expect(polySubpath('0 0 10 0', false)!.nodes.length).toBe(2);
    expect(polySubpath('3 4', true)).toBeNull();
    expect(numberList(' 1,2 -3.5e1 .5')).toEqual([1, 2, -35, 0.5]);
  });
});

describe('transforms', () => {
  it('applied right to left, like SVG', () => {
    const m = parseTransform('translate(10, 20) scale(2)')!;
    expect(applyMatrix(m, { x: 1, y: 1 })).toEqual({ x: 12, y: 22 });
    const r = parseTransform('rotate(90 10 10)')!;
    const p = applyMatrix(r, { x: 20, y: 10 });
    near(p.x, 10);
    near(p.y, 20);
    expect(parseTransform('matrix(1 0 0 1 5 6)')).toEqual([1, 0, 0, 1, 5, 6]);
    expect(parseTransform('')).toEqual([1, 0, 0, 1, 0, 0]);
  });
  it('an unreadable list is none', () => {
    expect(parseTransform('rotate(')).toBeNull();
    expect(parseTransform('spin(3)')).toBeNull();
  });
  it('points move by the matrix, handles by its linear part; a length scales by √det', () => {
    const [s] = parsePathData('M0 0 C0 10 10 10 10 0');
    const m = parseTransform('translate(100 0) scale(2)')!;
    const [t] = transformSubpaths([s!], m);
    expect(t!.nodes[0]!.p).toEqual({ x: 100, y: 0 });
    expect(t!.nodes[0]!.out).toEqual({ x: 0, y: 20 });
    expect(matrixScale(m)).toBe(2);
  });
});

describe('paints', () => {
  const black = '#000000ff';
  it('colours: hex, functions, names, currentColor', () => {
    expect(svgColour('#F00', black)).toBe('#ff0000ff');
    expect(svgColour('rgb(0, 128, 255)', black)).toBe('#0080ffff');
    expect(svgColour('hsl(120, 100%, 50%)', black)).toBe('#00ff00ff');
    expect(svgColour('Tomato', black)).toBe('#ff6347ff');
    expect(svgColour('currentColor', '#123456ff')).toBe('#123456ff');
    expect(svgColour('nope', black)).toBeNull();
  });
  it('none, a gradient of the file (its fallback kept), never a reference outside it', () => {
    expect(svgPaint('none', black)).toEqual({ kind: 'none' });
    expect(svgPaint('url(#g1) red', black)).toEqual({
      kind: 'ref',
      id: 'g1',
      fallback: { kind: 'colour', colour: '#ff0000ff' },
    });
    expect(svgPaint('url(http://evil.example/x.svg#a)', black)).toEqual({ kind: 'none' });
    expect(svgPaint('url(https://evil.example/x#a) blue', black)).toEqual({ kind: 'colour', colour: '#0000ffff' });
    expect(svgPaint('bogus', black)).toBeNull();
  });
  it('opacities folded into the alpha', () => {
    expect(svgOpacity('50%')).toBe(0.5);
    expect(svgOpacity('2')).toBe(1);
    expect(svgOpacity('')).toBeNull();
    expect(fadeColour('#ff000080', 0.5)).toBe('#ff000040');
    expect(fadeColour('#ff0000ff', 1)).toBe('#ff0000ff');
  });
});
