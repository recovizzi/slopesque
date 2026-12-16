// Fitting a drawing to its page (spec draw-app « Recadrer », « Couvrir un cadre »): the canvas resized with its layers
// following in proportion, or kept in the middle; a layer scaled to cover a box (a 4:3 picture over a square page and
// its bleed), centred on it, unturned.
import { describe, expect, it } from 'vitest';
import { evolving } from '../levels/test-support.js';
import { animated, ids } from '../anim/test-support.js';
import { layerBounds } from '../geometry/bounds.js';
import { makeImage } from '../layers.js';
import { blank, blob, plus, rect, withRects } from '../test-support.js';
import type { DrawDocument } from '../types.js';
import { reframe } from './canvas.js';
import { coverBox } from './layers.js';

describe('reframe', () => {
  it('in proportion: every layer’s place follows, its size kept; the same size: the same document', () => {
    const d = withRects(2); // 1024 × 768, rectangles at (100, 100), (200, 100)
    const r = reframe(d, { width: 512, height: 1536 }, 'proportional');
    expect(r.canvas).toMatchObject({ width: 512, height: 1536 });
    expect(r.layers.map(l => [l.t.x, l.t.y, l.t.scaleX])).toEqual([
      [50, 200, 1],
      [100, 200, 1],
    ]);
    expect(reframe(d, { width: 1024, height: 768 }, 'proportional')).toBe(d);
  });

  it('in proportion: an evolution’s steps follow too', () => {
    const d = animated(3);
    const [a, , c] = ids(d);
    const doc = { ...d, layers: [...d.layers, evolving(rect(d), a, c, { x: 400 })] };
    const r = reframe(doc, { width: 400, height: 400 }, 'proportional');
    const l = r.layers.at(-1)!;
    expect(l.motion!.keys.map(k => k.pose.t.x)).toEqual([50, 200]);
    expect(l.t.x).toBe(50);
  });

  it('centred: the layers keep their place around the middle', () => {
    const d = withRects(1);
    const r = reframe(d, { width: 1224, height: 668 }, 'centre');
    expect(r.canvas).toMatchObject({ width: 1224, height: 668 });
    expect([r.layers[0].t.x, r.layers[0].t.y]).toEqual([200, 50]);
  });

  it('shifted: everything moves by the shift, the shift back gives the document again', () => {
    const d = withRects(2);
    const r = reframe(d, { width: 900, height: 600 }, { dx: -40, dy: 25 });
    expect(r.canvas).toMatchObject({ width: 900, height: 600 });
    expect(r.layers.map(l => [l.t.x, l.t.y])).toEqual([
      [60, 125],
      [160, 125],
    ]);
    expect(reframe(r, { width: 1024, height: 768 }, { dx: 40, dy: -25 })).toEqual(d);
  });
});

describe('coverBox', () => {
  const picture = (doc: DrawDocument) => {
    const d = { ...doc, assets: { [blob('a')]: { mime: 'image/webp', w: 400, h: 300, bytes: 10 } } };
    return plus(d, makeImage(d, { asset: blob('a'), w: 400, h: 300 }, { x: 10, y: 10, rotation: 30 }));
  };

  it('a 4:3 picture covers a square page and its bleed: scaled uniformly, centred, unturned', () => {
    const d = picture(blank());
    const id = d.layers[0].id;
    const box = { x: -36, y: -36, w: 2552, h: 2552 };
    const r = coverBox(d, id, box);
    const l = r.layers[0];
    expect(l.t.rotation).toBe(0);
    expect(l.t.scaleX).toBeCloseTo(2552 / 300);
    expect(l.t.scaleY).toBeCloseTo(2552 / 300);
    const b = layerBounds(l)!;
    expect(b.h).toBeCloseTo(box.h);
    expect(b.w).toBeGreaterThan(box.w);
    expect(b.x + b.w / 2).toBeCloseTo(box.x + box.w / 2);
    expect(b.y + b.h / 2).toBeCloseTo(box.y + box.h / 2);
    expect(coverBox(r, id, box)).toBe(r);
  });

  it('a flipped picture covers the same; a locked one or a composition stays', () => {
    const d = picture(blank());
    const id = d.layers[0].id;
    const flipped = { ...d, layers: [{ ...d.layers[0], t: { ...d.layers[0].t, flipX: true } }] };
    const box = { x: 0, y: 0, w: 1000, h: 500 };
    const b = layerBounds(coverBox(flipped, id, box).layers[0])!;
    expect([b.x, b.y, b.w, b.h].map(Math.round)).toEqual([0, -125, 1000, 750]);
    const locked = { ...d, layers: [{ ...d.layers[0], locked: true }] };
    expect(coverBox(locked, id, box)).toBe(locked);
  });
});
