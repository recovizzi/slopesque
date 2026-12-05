// @vitest-environment happy-dom
// The V1 effects on Fabric's objects: the gradient over the layer's local box (the model's geometry, from each painted
// object's own corner), the shadow, the blur filtering the cached picture, and a cache of its own for those two.
import { Gradient, Group, Shadow, type FabricObject } from 'fabric';
import {
  gradientGeometry,
  localBounds,
  makeVector,
  setEffect,
  type DrawDocument,
  type Path as DocPath,
} from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { blank, plus, withRects } from '../test/docs';
import { buildLayer } from './build';
import { effectCaching } from './effects';
import { ImageCache } from './images';
import { LayerScene } from './scene';

const ctx = { blobs: new Map(), images: new ImageCache() };
const gradient = { kind: 'gradient' as const, from: '#ff0000ff', to: '#0000ffff', angle: 0, radial: false };
const shadow = { kind: 'shadow' as const, dx: 3, dy: 4, blur: 10, colour: '#00000080' };

const square = (id: string, x: number, y: number): DocPath => ({
  id,
  subpaths: [
    {
      nodes: [
        { p: { x, y }, in: null, out: null, kind: 'corner' },
        { p: { x: x + 20, y }, in: null, out: null, kind: 'corner' },
        { p: { x: x + 20, y: y + 20 }, in: null, out: null, kind: 'corner' },
      ],
      closed: true,
    },
  ],
  fill: '#336699ff',
  stroke: null,
  rule: 'nonzero',
});

/** Where a gradient's line starts and ends in the layer's plane (its coordinates are from the object's corner). */
function line(obj: FabricObject) {
  const g = obj.fill as Gradient<'linear'>;
  const c = obj.getCenterPoint();
  const corner = { x: c.x - obj.width / 2, y: c.y - obj.height / 2 };
  return {
    x1: g.coords.x1 + corner.x,
    y1: g.coords.y1 + corner.y,
    x2: g.coords.x2 + corner.x,
    y2: g.coords.y2 + corner.y,
  };
}

describe('the effects on Fabric', () => {
  test('a gradient in place of a shape’s fill, along the model’s line over its local box', () => {
    const d = withRects(1);
    const layer = setEffect(d, [d.layers[0].id], gradient).layers[0];
    const { obj } = buildLayer(layer, ctx);
    expect(obj.fill).toBeInstanceOf(Gradient);
    expect(typeof obj.stroke).toBe('string');
    const g = gradientGeometry(gradient, localBounds(layer)!);
    expect(g.radial).toBe(false);
    if (!g.radial) expect(line(obj)).toEqual({ x1: g.x1, y1: g.y1, x2: g.x2, y2: g.y2 });
  });

  test('one gradient over a vector’s paths: each path’s line is the same in the layer’s plane', () => {
    let d: DrawDocument = blank();
    d = plus(d, makeVector(d, [square('a', 0, 0), square('b', 60, 30)], { x: 100, y: 100 }));
    const layer = setEffect(d, [d.layers[0].id], { ...gradient, angle: 30 }).layers[0];
    const { obj } = buildLayer(layer, ctx);
    const [a, b] = (obj as Group).getObjects();
    const [la, lb] = [line(a), line(b)];
    for (const k of ['x1', 'y1', 'x2', 'y2'] as const) expect(la[k]).toBeCloseTo(lb[k], 6);
  });

  test('a radial gradient from the box’s centre to its farthest corner', () => {
    const d = withRects(1);
    const layer = setEffect(d, [d.layers[0].id], { ...gradient, radial: true }).layers[0];
    const g = buildLayer(layer, ctx).obj.fill as Gradient<'radial'>;
    expect(g.type).toBe('radial');
    expect(g.coords).toMatchObject({ x1: 50, y1: 25, r1: 0, x2: 50, y2: 25 });
    expect(g.coords.r2).toBeCloseTo(Math.hypot(102, 52) / 2, 6);
  });

  test('a shadow on the whole object, which then keeps a cache of its own', () => {
    const d = withRects(2);
    const doc = setEffect(d, [d.layers[0].id], shadow);
    const { obj } = buildLayer(doc.layers[0], ctx);
    expect(obj.shadow).toBeInstanceOf(Shadow);
    expect(obj.shadow).toMatchObject({ color: '#00000080', blur: 10, offsetX: 3, offsetY: 4, affectStroke: true });
    expect(effectCaching(doc.layers[0])).toBe(true);
    expect(effectCaching(setEffect(d, [d.layers[0].id], gradient).layers[0])).toBe(false);
    const host = { objects: [] as FabricObject[] };
    const scene = new LayerScene(
      {
        getObjects: () => host.objects,
        insertAt: (i, ...o) => host.objects.splice(i, 0, ...o).length,
        remove: (...o) => ((host.objects = host.objects.filter(x => !o.includes(x))), o),
        moveObjectTo: () => true,
      },
      ctx,
      () => {},
    );
    scene.show(doc);
    expect(scene.objectOf(doc.layers[0].id)!.objectCaching).toBe(true);
    expect(scene.objectOf(doc.layers[1].id)!.objectCaching).toBe(false);
  });

  test('a blur filters the cached picture as it is drawn, in canvas pixels, then lets the context be', () => {
    const d = withRects(1);
    const layer = setEffect(d, [d.layers[0].id], { kind: 'blur', radius: 5 }).layers[0];
    const { obj } = buildLayer(layer, ctx);
    const drawn: string[] = [];
    const fake = {
      filter: 'none',
      scale() {},
      drawImage() {
        drawn.push(this.filter);
      },
    };
    obj.drawCacheOnCanvas.call(obj as never, fake as never);
    expect(drawn).toEqual(['blur(5px)']);
    expect(fake.filter).toBe('none');
  });
});
