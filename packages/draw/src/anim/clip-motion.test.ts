// An evolution clipped to a range of frames (add-draw-motion task 4.1: a step outside a composition's span replaced
// by one at its bound, at the state computed there). Written to hold with any correct `layerAt`.
import { describe, expect, it } from 'vitest';
import { rect } from '../test-support.js';
import { evolving } from '../levels/test-support.js';
import type { DrawDocument, Layer } from '../types.js';
import { clipMotion } from './clip-motion.js';
import { layerAt } from './motion.js';
import { poseOf } from './pose.js';
import { animated, ids } from './test-support.js';

/** A rectangle evolving from frame `a` to frame `b` of a 12-frame animation (its end's transform patched). */
function setup(a: number, b: number, end = {}, turns = 0): { d: DrawDocument; l: Layer } {
  const d = animated(12);
  const f = ids(d);
  const l = evolving(rect(d), f[a], f[b], end);
  const keys = l.motion!.keys.map((k, i) => (i ? k : { ...k, turns }));
  return { d, l: { ...l, motion: { keys } } };
}

describe('clipMotion', () => {
  it('keeps an evolution inside the range as it is', () => {
    const { d, l } = setup(2, 6, { x: 400 });
    expect(clipMotion(d, l, 2, 6)).toBe(l);
    expect(clipMotion(d, l, 0, 11)).toBe(l);
  });

  it('cuts a passage at both bounds: the states there, the layer reflecting its new first step', () => {
    const { d, l } = setup(0, 10, { x: 400, rotation: 90 });
    const c = clipMotion(d, l, 3, 7);
    const f = ids(d);
    expect(c.motion!.keys.map(k => k.frame)).toEqual([f[3], f[7]]);
    expect(c.motion!.keys[0].pose).toEqual(poseOf(layerAt(d, l, 3)));
    expect(c.motion!.keys[1].pose).toEqual(poseOf(layerAt(d, l, 7)));
    expect(poseOf(c)).toEqual(c.motion!.keys[0].pose);
  });

  it('re-reads the whole turns of a cut passage from the travel left', () => {
    const { d, l } = setup(0, 10, {}, 2); // two whole turns, clockwise, over 1 s
    const first = clipMotion(d, l, 0, 5);
    expect(first.motion!.keys.map(k => k.turns)).toEqual([1, 0]); // the last step's options are unused
    const late = clipMotion(d, l, 5, 11);
    expect(late.motion!.keys[0].turns).toBe(1);
    const none = setup(0, 10, { rotation: 90 });
    expect(clipMotion(none.d, none.l, 0, 4).motion!.keys[0].turns).toBe(0);
  });

  it('holds one state over the range: no evolution left, the layer at that state', () => {
    const before = setup(0, 2, { x: 500 });
    const held = clipMotion(before.d, before.l, 5, 9); // after the « Fin »: the « Fin »'s state
    expect(held.motion).toBeNull();
    expect(poseOf(held)).toEqual(poseOf(layerAt(before.d, before.l, 5)));
    const after = setup(8, 10, { x: 500 });
    const start = clipMotion(after.d, after.l, 1, 4); // before the « Début »: the « Début »'s state
    expect(start.motion).toBeNull();
    expect(poseOf(start)).toEqual(poseOf(after.l));
  });
});
