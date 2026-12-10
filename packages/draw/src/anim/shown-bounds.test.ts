import { describe, expect, it } from 'vitest';
import { contentBounds, layerBounds, unionRects } from '../geometry/bounds.js';
import { comp, evolving } from '../levels/test-support.js';
import { growCanvas } from '../ops/canvas.js';
import { FULL_PROFILE } from '../profile.js';
import { rect, withRects } from '../test-support.js';
import type { DrawDocument, Layer } from '../types.js';
import { compFrameAt } from './comp-time.js';
import { frameView } from './frame-edit.js';
import { layerAt } from './motion.js';
import { shownBounds } from './shown-bounds.js';
import { animated, ids } from './test-support.js';

/** An animation of `n` frames holding only `make`'s layers (no « Animation » layer covering the board). */
function only(n: number, make: (d: DrawDocument, f: string[]) => Layer[]): DrawDocument {
  const d = animated(n);
  return { ...d, layers: make(d, ids(d)) };
}

const holds = (outer: { x: number; y: number; w: number; h: number } | null, inner: typeof outer) => {
  expect(outer).not.toBeNull();
  expect(inner).not.toBeNull();
  expect(inner!.x).toBeGreaterThanOrEqual(outer!.x);
  expect(inner!.y).toBeGreaterThanOrEqual(outer!.y);
  expect(inner!.x + inner!.w).toBeLessThanOrEqual(outer!.x + outer!.w);
  expect(inner!.y + inner!.h).toBeLessThanOrEqual(outer!.y + outer!.h);
};

describe('shownBounds', () => {
  it('is contentBounds when nothing evolves, still or animated', () => {
    const still = withRects(3);
    expect(shownBounds(still)).toEqual(contentBounds(still));
    const anim = only(5, d => [rect(d, 100, 100), rect(d, 400, 300)]);
    expect(shownBounds(anim)).toEqual(contentBounds(anim));
  });

  it('holds an evolving layer on every frame, the union of what the frames show', () => {
    const doc = only(5, (d, f) => [evolving(rect(d, 100, 100), f[0], f[4], { x: 600, y: 500 })]);
    const box = shownBounds(doc);
    for (let i = 0; i < 5; i++) holds(box, layerBounds(layerAt(doc, doc.layers[0], i)));
    const frames = [0, 1, 2, 3, 4].map(i => contentBounds(frameView(doc, i)));
    expect(box).toEqual(unionRects(frames));
  });

  it('holds a composition whose layer evolves inside, on the frame it shows', () => {
    const doc = only(4, d => {
      const inner = rect(d, 100, 100);
      const c = comp(d, [inner], 4);
      const f = c.timeline.frames.map(x => x.id);
      return [{ ...c, layers: [evolving(inner, f[0], f[3], { x: 700, y: 650 })] }];
    });
    const c = doc.layers[0];
    if (c.kind !== 'comp') throw new Error('no composition');
    const last = compFrameAt(doc, c, 3);
    expect(last).toBe(3);
    const end = layerAt({ ...doc, layers: c.layers, timeline: c.timeline }, c.layers[0], last);
    const box = shownBounds(doc)!;
    expect(box.x + box.w).toBeGreaterThanOrEqual(Math.floor(layerBounds(end)!.x + layerBounds(end)!.w));
    expect(box.y + box.h).toBeGreaterThanOrEqual(Math.floor(layerBounds(end)!.y + layerBounds(end)!.h));
    expect(box).not.toEqual(contentBounds(doc));
  });

  it('grows « Libre » to hold where the evolution goes, not only its « Début »', () => {
    const anim = animated(5);
    const start = { ...anim, canvas: { ...anim.canvas, format: 'free' as const, width: 400, height: 300 } };
    const f = ids(start);
    const doc: DrawDocument = { ...start, layers: [evolving(rect(start, 100, 100), f[0], f[4], { x: 600 })] };
    expect(growCanvas({ ...doc, layers: [rect(start, 100, 100)] }, FULL_PROFILE).canvas.width).toBe(400);
    const grown = growCanvas(doc, FULL_PROFILE);
    expect(grown.canvas.width).toBeGreaterThanOrEqual(651);
  });
});
