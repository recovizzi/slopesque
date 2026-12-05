// The rest of the project around an open composition: each parent at the frame that shows the composition's current
// one (the frame the editor was on there when it still does, else the first that does), its layers below and above
// the composition, brought into the composition's plane; a key that changes only with what they show.
import { compAt, framesOf, IDENTITY_MATRIX, makeShape, setPlayback, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animatedDoc } from '../test/anim';
import { plus } from '../test/docs';
import { composed } from '../test/levels';
import { restIndices, restParts } from './rest';

/** 12 frames of 100 ms: under, a rectangle made a composition (4 frames of its own: frames 0–3 copied, then cut to
 *  4 by its span), over, an ellipse. */
function scene() {
  let d = animatedDoc(12);
  const rect = makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x: 100, y: 100 });
  d = plus(d, rect);
  d = plus(d, makeShape(d, { shape: 'ellipse', w: 60, h: 60, strokeWidth: 0 }, { x: 300, y: 100 }));
  const { doc, id } = composed(d, [], [rect.id]);
  const comp = compAt(doc, [id])!;
  const inner = { ...comp, timeline: { frames: comp.timeline.frames.slice(0, 4) } };
  const four: DrawDocument = { ...doc, layers: doc.layers.map(l => (l.id === id ? inner : l)) };
  return { doc: four, id };
}

describe('restIndices', () => {
  test('the remembered frame when it shows the open frame, else the first that does', () => {
    const { doc, id } = scene();
    const frames = framesOf(doc).map(f => f.id);
    expect(restIndices(doc, [id], 2, () => null)).toEqual([2]);
    expect(restIndices(doc, [id], 2, () => frames[6])).toEqual([6]); // 6 % 4 = 2
    expect(restIndices(doc, [id], 2, () => frames[5])).toEqual([2]);
    const once = setPlayback(doc, id, 'once');
    expect(restIndices(once, [id], 3, () => frames[9])).toEqual([9]); // its last frame, held
  });
});

describe('restParts', () => {
  test('the animated layer under, the ellipse over, in the composition’s plane; the same key for the same rest', () => {
    const { doc, id } = scene();
    const r = restParts(doc, [id], [2]);
    expect(r.under.map(p => p.steps.map(s => s.layer.name))).toEqual([['Animation']]);
    expect(r.over.map(p => p.steps.map(s => s.layer.kind))).toEqual([['shape']]);
    expect(r.under[0].matrix.map(n => +n.toFixed(6))).toEqual([...IDENTITY_MATRIX]);
    expect(restParts(doc, [id], [2]).key).toBe(r.key);
    expect(restParts(doc, [id], [3]).key).not.toBe(r.key);
  });
});
