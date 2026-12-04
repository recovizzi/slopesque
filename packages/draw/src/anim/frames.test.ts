import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import { FULL_PROFILE, type EditorProfile } from '../profile.js';
import { blank, withRects } from '../test-support.js';
import type { DrawDocument } from '../types.js';
import {
  addFrame,
  boomerangFrames,
  deleteFrames,
  duplicateFrames,
  everyOtherFrame,
  keepFrames,
  reverseFrames,
} from './frames.js';
import { setDelays } from './delays.js';
import { setSpan } from './still.js';
import { animated, framesLayer, ids, withText } from './test-support.js';
import { spanIndices } from './timeline.js';

const ok = <T extends object>(r: ({ ok: true; doc: DrawDocument } & T) | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r;
};
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d))).ok).toBe(true);
const small = (frames: number, ms = 20_000): EditorProfile => ({
  ...FULL_PROFILE,
  animation: { ...FULL_PROFILE.animation!, frames, ms },
});
/** A document whose frames last 100, 200, 300… ms, a text on top with a span. */
function timed(n: number): DrawDocument {
  let d = animated(n);
  ids(d).forEach((id, i) => (d = ok(setDelays(d, [id], 100 * (i + 1), FULL_PROFILE)).doc));
  return withText(d);
}
const delays = (d: DrawDocument) => d.timeline!.frames.map(f => f.ms);

describe('adding a frame', () => {
  it('puts a blank frame of the initial delay after the given one, with blank cells', () => {
    const d = animated(3);
    const [a, b, c] = ids(d);
    const r = ok(addFrame(d, a, FULL_PROFILE));
    expect(ids(r.doc)).toEqual([a, r.ids[0], b, c]);
    expect(r.doc.timeline!.frames[1].ms).toBe(100);
    expect(framesLayer(r.doc).cells[r.ids[0]]).toEqual({ base: { from: 'blank' }, stamps: [] });
    expect(ok(addFrame(d, 'nope', FULL_PROFILE)).doc.timeline!.frames.at(-1)!.id).not.toBe(c);
    valid(r.doc);
  });

  it('is refused beyond the frames and the length, or without animation in the profile', () => {
    expect(addFrame(animated(3), ids(animated(3))[0], small(3))).toEqual({
      ok: false,
      refusal: { kind: 'frames', limit: 3, count: 4 },
    });
    const d = animated(2);
    expect(addFrame(d, ids(d)[0], small(150, 250))).toEqual({
      ok: false,
      refusal: { kind: 'duration', limit: 250, ms: 300 },
    });
    expect(addFrame(d, ids(d)[0], { ...FULL_PROFILE, animation: null })).toEqual({
      ok: false,
      refusal: { kind: 'animation' },
    });
  });

  it('leaves a still document as it is', () => {
    const d = blank();
    expect(addFrame(d, 'x', FULL_PROFILE)).toEqual({ ok: true, doc: d, ids: [] });
  });
});

describe('duplicating frames', () => {
  it('inserts linked copies of the selection after its last frame, in order, with their delays', () => {
    const d = timed(4);
    const [a, b, c, e] = ids(d);
    const r = ok(duplicateFrames(d, [c, b, 'nope'], FULL_PROFILE));
    expect(r.ids).toHaveLength(2);
    expect(ids(r.doc)).toEqual([a, b, c, ...r.ids, e]);
    expect(delays(r.doc)).toEqual([100, 200, 300, 200, 300, 400]);
    const cells = framesLayer(r.doc).cells;
    expect(cells[r.ids[0]]).toBe(cells[b]);
    expect(cells[r.ids[1]]).toBe(cells[c]);
    expect(r.doc.layers[1]).toBe(d.layers[1]);
    valid(r.doc);
  });

  it('is refused when the copies pass the limits, and changes nothing without a selection', () => {
    const d = animated(3);
    expect(duplicateFrames(d, ids(d), small(5))).toMatchObject({ ok: false, refusal: { kind: 'frames', count: 6 } });
    expect(duplicateFrames(d, [], FULL_PROFILE)).toEqual({ ok: true, doc: d, ids: [] });
  });
});

describe('deleting frames', () => {
  it('drops the frames and their cells; one frame always stays', () => {
    const d = timed(4);
    const [a, b, c, e] = ids(d);
    const n = deleteFrames(d, [b, c]);
    expect(ids(n)).toEqual([a, e]);
    expect(Object.keys(framesLayer(n).cells).sort()).toEqual([a, e].sort());
    expect(deleteFrames(d, ids(d))).toBe(d);
    expect(deleteFrames(d, ['nope'])).toBe(d);
    expect(deleteFrames(blank(), ['x']).timeline).toBeNull();
    valid(n);
  });

  it('slides a deleted span bound inward, and flags a span left without frames', () => {
    const d0 = timed(6);
    const [f1, f2, f3, f4, f5, f6] = ids(d0);
    const text = d0.layers[1].id;
    const d = setSpan(d0, text, [f2, f5]);
    const n = deleteFrames(d, [f2, f5, f6]);
    expect(n.layers[1].span).toEqual({ from: f3, to: f4 });
    expect(spanIndices(n, n.layers[1])).toEqual({ from: 1, to: 2 });
    const gone = deleteFrames(d, [f2, f3, f4, f5]);
    expect(gone.layers[1].span).toEqual({ empty: true });
    expect(spanIndices(gone, gone.layers[1])).toBe('none');
    expect(gone.layers.map(l => l.id)).toEqual(d.layers.map(l => l.id));
    valid(gone);
    expect(deleteFrames(d, [f1]).layers[1]).toBe(d.layers[1]);
  });

  it('keeps only the selection', () => {
    const d = timed(5);
    const [, b, c] = ids(d);
    expect(ids(keepFrames(d, [c, b]))).toEqual([b, c]);
    expect(keepFrames(d, [])).toBe(d);
    expect(keepFrames(d, ids(d))).toBe(d);
  });
});

describe('reordering frames', () => {
  it('reverses the selection in its places; a span inside it keeps its frames', () => {
    const d0 = timed(6);
    const [f1, f2, f3, f4, f5, f6] = ids(d0);
    const d = setSpan(d0, d0.layers[1].id, [f3, f4]);
    const n = reverseFrames(d, [f2, f3, f4, f5]);
    expect(ids(n)).toEqual([f1, f5, f4, f3, f2, f6]);
    expect(delays(n)).toEqual([100, 500, 400, 300, 200, 600]);
    expect(n.layers[1].span).toEqual({ from: f4, to: f3 });
    expect(spanIndices(n, n.layers[1])).toEqual({ from: 2, to: 3 });
    expect(n.layers[0]).toBe(d.layers[0]);
    expect(reverseFrames(d, [f1])).toBe(d);
    valid(n);
  });

  it('plays a boomerang: back without the turn, and without the first frame when it is the whole timeline', () => {
    const d = timed(5);
    const [f1, f2, f3, f4, f5] = ids(d);
    const whole = ok(boomerangFrames(d, ids(d), FULL_PROFILE));
    expect(delays(whole.doc)).toEqual([100, 200, 300, 400, 500, 400, 300, 200]);
    const cells = framesLayer(whole.doc).cells;
    expect(whole.ids.map(id => cells[id])).toEqual([f4, f3, f2].map(id => cells[id]));
    expect(cells[whole.ids[0]]).toBe(cells[f4]);
    const part = ok(boomerangFrames(d, [f2, f3, f4], FULL_PROFILE));
    expect(ids(part.doc)).toEqual([f1, f2, f3, f4, ...part.ids, f5]);
    expect(delays(part.doc)).toEqual([100, 200, 300, 400, 300, 200, 500]);
    expect(boomerangFrames(animated(2), ids(animated(2)), FULL_PROFILE)).toMatchObject({ ids: [] });
    expect(boomerangFrames(d, ids(d), small(7))).toMatchObject({ ok: false, refusal: { kind: 'frames' } });
  });

  it('keeps one frame in two, the delays summed (the longest delay at most)', () => {
    const d = timed(5);
    const [f1, f2, f3, f4, f5] = ids(d);
    const n = everyOtherFrame(d, ids(d), FULL_PROFILE);
    expect(ids(n)).toEqual([f1, f3, f5]);
    expect(delays(n)).toEqual([300, 700, 500]);
    expect(ids(everyOtherFrame(d, [f2, f3, f4], FULL_PROFILE))).toEqual([f1, f2, f4, f5]);
    let long = d;
    for (const id of [f1, f2]) long = ok(setDelays(long, [id], 6000, FULL_PROFILE)).doc;
    expect(delays(everyOtherFrame(long, [f1, f2], FULL_PROFILE))[0]).toBe(10_000);
    expect(everyOtherFrame(d, [f1], FULL_PROFILE)).toBe(d);
    valid(n);
  });
});

describe('a still document', () => {
  it('is left as it is by every frame action', () => {
    const d = withRects(2);
    expect(deleteFrames(d, ['x'])).toBe(d);
    expect(keepFrames(d, ['x'])).toBe(d);
    expect(reverseFrames(d, ['x', 'y'])).toBe(d);
    expect(everyOtherFrame(d, ['x', 'y'], FULL_PROFILE)).toBe(d);
    expect(duplicateFrames(d, ['x'], FULL_PROFILE)).toMatchObject({ ok: true, doc: d });
    expect(boomerangFrames(d, ['x', 'y'], FULL_PROFILE)).toMatchObject({ ok: true, doc: d });
  });
});
