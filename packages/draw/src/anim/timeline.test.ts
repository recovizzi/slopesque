import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { setHidden } from '../ops/layers.js';
import { ANIM_LIMITS, FULL_PROFILE } from '../profile.js';
import { blank, withRects } from '../test-support.js';
import type { DrawDocument } from '../types.js';
import { changeSpeed, setDelays } from './delays.js';
import { clearSpan, makeAnimated, setSpan } from './still.js';
import { animated, framesLayer, ids, withText } from './test-support.js';
import {
  frameAtTime,
  frameIndex,
  frameRange,
  importDelay,
  isAnimated,
  orderedFrames,
  spanIndices,
  stepFrame,
  timelineRefusal,
  totalMs,
  visibleAt,
} from './timeline.js';

const ok = (r: { ok: true; doc: DrawDocument } | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r.doc;
};
const delays = (d: DrawDocument) => d.timeline!.frames.map(f => f.ms);

describe('reading the timeline', () => {
  it('orders a selection, takes a range from one key to another in either order, steps with a loop', () => {
    const d = animated(5);
    const [f1, f2, f3, f4, f5] = ids(d);
    expect(isAnimated(d)).toBe(true);
    expect(isAnimated(blank())).toBe(false);
    expect(frameIndex(d, f3)).toBe(2);
    expect(frameIndex(d, 'x')).toBe(-1);
    expect(orderedFrames(d, [f4, 'x', f1, f4])).toEqual([f1, f4]);
    expect(frameRange(d, f4, f2)).toEqual([f2, f3, f4]);
    expect(frameRange(d, f2, f2)).toEqual([f2]);
    expect(frameRange(d, f2, 'x')).toEqual([]);
    expect(stepFrame(d, f5, 1)).toBe(f1);
    expect(stepFrame(d, f1, -1)).toBe(f5);
    expect(stepFrame(d, f2, 7)).toBe(f4);
    expect(stepFrame(d, 'x', 1)).toBeNull();
  });

  it('adds the delays up and finds the frame shown at a time, looping', () => {
    let d = animated(3);
    const [a, b, c] = ids(d);
    d = ok(setDelays(d, [b], 250, FULL_PROFILE));
    expect(totalMs(d)).toBe(450);
    expect(totalMs(d, [a, b])).toBe(350);
    expect(totalMs(blank())).toBe(0);
    expect([0, 99, 100, 349, 350, 449, 450, 1000].map(t => frameAtTime(d, t))).toEqual([a, a, b, b, c, c, a, b]);
    expect(frameAtTime(d, -1)).toBe(c);
    expect(frameAtTime(blank(), 10)).toBeNull();
  });

  it('shows a layer on its span only, hidden never, a still layer always', () => {
    let d = withText(animated(5));
    const [, f2, , f4] = ids(d);
    const text = d.layers[1];
    expect(spanIndices(d, text)).toBe('all');
    d = setSpan(d, text.id, [f4, f2]);
    expect(d.layers[1].span).toEqual({ from: f2, to: f4 });
    expect(spanIndices(d, d.layers[1])).toEqual({ from: 1, to: 3 });
    expect([0, 1, 2, 3, 4].map(i => visibleAt(d, d.layers[1], i))).toEqual([false, true, true, true, false]);
    expect(visibleAt(setHidden(d, text.id, true), setHidden(d, text.id, true).layers[1], 2)).toBe(false);
    expect(setSpan(d, text.id, [f2, f4])).toBe(d);
    expect(setSpan(d, text.id, [])).toBe(d);
    const all = clearSpan(d, text.id);
    expect(all.layers[1].span).toBeNull();
    expect(clearSpan(all, text.id)).toBe(all);
    expect(parseDocument(d).ok).toBe(true);
    const still = withRects(1);
    expect(visibleAt(still, still.layers[0], 7)).toBe(true);
  });

  it('reads an imported delay as browsers do, refuses past the limits', () => {
    expect([0, 10, 11, 14, 15, 80, 12_345, NaN].map(ms => importDelay(ms, ANIM_LIMITS))).toEqual([
      100, 100, 20, 20, 20, 80, 10_000, 100,
    ]);
    expect(timelineRefusal(150, 20_000, ANIM_LIMITS)).toBeNull();
    expect(timelineRefusal(151, 0, ANIM_LIMITS)).toEqual({ kind: 'frames', limit: 150, count: 151 });
    expect(timelineRefusal(1, 20_010, ANIM_LIMITS)).toEqual({ kind: 'duration', limit: 20_000, ms: 20_010 });
  });
});

describe('the delays', () => {
  it('sets one delay on the selection, rounded to 10 ms between 20 ms and 10 s', () => {
    const d = animated(3);
    const [a, b, c] = ids(d);
    expect(delays(ok(setDelays(d, [a, c], 123, FULL_PROFILE)))).toEqual([120, 100, 120]);
    expect(delays(ok(setDelays(d, [b], 5, FULL_PROFILE)))).toEqual([100, 20, 100]);
    expect(delays(ok(setDelays(d, [b], 99_999, FULL_PROFILE)))).toEqual([100, 10_000, 100]);
    expect(ok(setDelays(d, [b], 100, FULL_PROFILE))).toBe(d);
    expect(ok(setDelays(d, [], 300, FULL_PROFILE))).toBe(d);
  });

  it('changes the speed (×2 halves the delays, ×0,5 doubles them); refused past the total length', () => {
    const d = animated(3);
    const [a, b] = ids(d);
    expect(delays(ok(changeSpeed(d, [a, b], 2, FULL_PROFILE)))).toEqual([50, 50, 100]);
    expect(delays(ok(changeSpeed(d, ids(d), 0.5, FULL_PROFILE)))).toEqual([200, 200, 200]);
    expect(ok(changeSpeed(d, [a], 0, FULL_PROFILE))).toBe(d);
    expect(ok(changeSpeed(d, [a], NaN, FULL_PROFILE))).toBe(d);
    const slow = ok(setDelays(d, ids(d), 6000, FULL_PROFILE));
    expect(changeSpeed(slow, ids(d), 0.5, FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'duration', limit: 20_000, ms: 30_000 },
    });
    expect(setDelays(d, ids(d), 10_000, FULL_PROFILE)).toMatchObject({ ok: false, refusal: { kind: 'duration' } });
    expect(setDelays(d, [a], 200, { ...FULL_PROFILE, animation: null })).toEqual({
      ok: false,
      refusal: { kind: 'animation' },
    });
  });
});

describe('making a still project animated', () => {
  it('adds one frame of the initial delay and an empty « Animation » layer on top', () => {
    const d = withRects(2);
    const small = { ...d, canvas: { ...d.canvas, width: 800, height: 600 } };
    const r = makeAnimated(small, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect(r.doc.timeline!.frames).toEqual([{ id: expect.any(String), ms: 100 }]);
    const f = framesLayer(r.doc);
    expect(r.layer).toBe(f.id);
    expect(r.doc.layers.at(-1)).toBe(f);
    expect(f).toMatchObject({ name: 'Animation', w: 800, h: 600, source: null, t: { x: 400, y: 300 } });
    expect(f.cells[ids(r.doc)[0]]).toEqual({ base: { from: 'blank' }, stamps: [] });
    expect(r.doc.layers.slice(0, 2)).toEqual(small.layers);
    expect(parseDocument(r.doc).ok).toBe(true);
    expect(makeAnimated(r.doc, FULL_PROFILE)).toEqual({ ok: true, doc: r.doc, layer: null });
  });

  it('is refused on a canvas larger than an animation, without room, or without animation', () => {
    expect(makeAnimated(blank(), FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'side', limit: 800, width: 1024, height: 768 },
    });
    const full = withRects(10);
    const fits = { ...full, canvas: { ...full.canvas, width: 640, height: 480 } };
    expect(makeAnimated(fits, FULL_PROFILE)).toEqual({ ok: false, refusal: { kind: 'layers', limit: 10, count: 10 } });
    expect(makeAnimated(fits, { ...FULL_PROFILE, animation: null })).toEqual({
      ok: false,
      refusal: { kind: 'animation' },
    });
  });
});
