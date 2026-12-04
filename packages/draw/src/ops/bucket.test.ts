import { describe, expect, it } from 'vitest';
import { makeShape, makeText, makeVector, makeZone } from '../layers.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, plus, withImage, withRects } from '../test-support.js';
import type { DrawDocument, Path } from '../types.js';
import { bucketFill, bucketTarget } from './bucket.js';
import { addInkStroke } from './ink.js';
import { setHidden, setLocked, setTransform } from './layers.js';
import { setZone, ZONE_AMOUNT } from './zone.js';

const RED = '#ff0000ff';
const corner = (x: number, y: number) => ({ p: { x, y }, in: null, out: null, kind: 'corner' as const });
const square = (x: number, y: number, s: number, fill: string | null): Path => ({
  id: `sq${x}`,
  subpaths: [{ nodes: [corner(x, y), corner(x + s, y), corner(x + s, y + s), corner(x, y + s)], closed: true }],
  fill,
  stroke: { paint: '#000000ff', width: 2, join: 'round', cap: 'round' },
  rule: 'nonzero',
});

describe('the bucket', () => {
  it('fills a shape’s inside, exactly: a star’s hollow between two branches is the background', () => {
    let d = blank();
    d = plus(d, makeShape(d, { shape: 'star', w: 100, h: 100, strokeWidth: 0 }, { x: 200, y: 200 }));
    const star = d.layers[0].id;
    expect(bucketTarget(d, { x: 200, y: 200 })).toEqual({ kind: 'fill', layer: star, item: 0 });
    const filled = bucketFill(d, { x: 200, y: 200 }, RED);
    expect(filled.layers[0]).toMatchObject({ fill: RED });
    // inside the star's box, between two branches (the top-left corner of its box)
    expect(bucketTarget(d, { x: 155, y: 155 })).toEqual({ kind: 'background' });
    expect(bucketFill(d, { x: 155, y: 155 }, RED).canvas.background).toBe(RED);
  });

  it('follows the layer’s transform', () => {
    const d0 = withRects(1); // 100 × 50 at (100, 100)
    const id = d0.layers[0].id;
    const d = setTransform(d0, id, { rotation: 90 });
    expect(bucketTarget(d, { x: 100, y: 140 }).kind).toBe('fill'); // 40 below the centre: inside once turned
    expect(bucketTarget(d, { x: 140, y: 100 }).kind).toBe('background');
  });

  it('recolours a line’s stroke, and only near it', () => {
    let d = blank();
    d = plus(d, makeShape(d, { shape: 'line', w: 100, h: 0, strokeWidth: 4 }, { x: 100, y: 100 }));
    expect(bucketTarget(d, { x: 120, y: 102 })).toMatchObject({ kind: 'stroke' });
    expect(bucketFill(d, { x: 120, y: 102 }, RED).layers[0]).toMatchObject({ stroke: { paint: RED } });
    expect(bucketTarget(d, { x: 120, y: 120 }).kind).toBe('background');
  });

  it('fills the piece of a vector under the pointer, the topmost first', () => {
    let d = blank();
    d = plus(d, makeVector(d, [square(0, 0, 40, '#00ff00ff'), square(20, 20, 40, null)], { x: 100, y: 100 }));
    const v = d.layers[0].id;
    expect(bucketTarget(d, { x: 135, y: 135 })).toEqual({ kind: 'fill', layer: v, item: 1 });
    expect(bucketTarget(d, { x: 105, y: 105 })).toEqual({ kind: 'fill', layer: v, item: 0 });
    const next = bucketFill(d, { x: 135, y: 135 }, RED).layers[0];
    expect(next.kind === 'vector' && next.items.map(i => i.fill)).toEqual(['#00ff00ff', RED]);
  });

  it('colours a text, and one ink stroke of its layer', () => {
    let d = blank();
    d = plus(
      d,
      makeText(
        d,
        { text: 'Bonne nuit', font: 'inter', size: 40, weight: 400, italic: false, align: 'left' },
        {
          x: 300,
          y: 300,
        },
      ),
    );
    expect(bucketFill(d, { x: 300, y: 300 }, RED).layers[0]).toMatchObject({ fill: RED });
    const stroke = { size: 10, colour: '#000000ff', smoothing: 0.5, thinning: 0.5 };
    let r = addInkStroke(d, { ...stroke, pts: [10, 10, 60, 10] }, { layer: null, fresh: false }, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    r = addInkStroke(r.doc, { ...stroke, pts: [10, 50, 60, 50] }, { layer: r.layer, fresh: false }, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const ink = bucketFill(r.doc, { x: 35, y: 50 }, RED).layers[1];
    expect(ink.kind === 'ink' && ink.strokes.map(s => s.colour)).toEqual(['#000000ff', RED]);
  });

  it('never fills a picture, a locked layer or what is under them; sees through a zone and a hidden layer', () => {
    let d: DrawDocument = withImage(blank(), 'a', 100); // 10 × 10 at (5, 5)
    expect(bucketTarget(d, { x: 5, y: 5 })).toEqual({ kind: 'none' });
    expect(bucketFill(d, { x: 5, y: 5 }, RED)).toBe(d);
    d = withRects(1);
    const id = d.layers[0].id;
    const locked = setLocked(d, id, true);
    expect(bucketFill(locked, { x: 100, y: 100 }, RED)).toBe(locked);
    expect(bucketTarget(setHidden(d, id, true), { x: 100, y: 100 })).toEqual({ kind: 'background' });
    d = plus(d, makeZone(d, { shape: 'rect', w: 300, h: 300, mode: 'blur', amount: 8 }, { x: 100, y: 100 }));
    expect(bucketTarget(d, { x: 100, y: 100 })).toMatchObject({ kind: 'fill', layer: id });
  });

  it('gives back the same document when nothing changes', () => {
    const d = bucketFill(withRects(1), { x: 100, y: 100 }, RED);
    expect(bucketFill(d, { x: 100, y: 100 }, RED)).toBe(d);
  });
});

describe('a zone’s settings', () => {
  it('change on a zone, the amount kept in its range; nothing else changes', () => {
    let d = blank();
    d = plus(d, makeZone(d, { shape: 'rect', w: 50, h: 50, mode: 'blur', amount: 8 }, { x: 50, y: 50 }));
    const id = d.layers[0].id;
    const next = setZone(d, id, { shape: 'ellipse', mode: 'pixelate', amount: 500 });
    expect(next.layers[0]).toMatchObject({ shape: 'ellipse', mode: 'pixelate', amount: ZONE_AMOUNT.max });
    expect(setZone(next, id, { mode: 'pixelate' })).toBe(next);
    expect(setZone(setLocked(d, id, true), id, { amount: 20 }).layers[0]).toMatchObject({ amount: 8 });
    const rects = withRects(1);
    expect(setZone(rects, rects.layers[0].id, { amount: 20 })).toBe(rects);
  });
});
