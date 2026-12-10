// « Faire évoluer » for a length, on one or several layers (spec « Évolution : faire évoluer un calque », scenarios
// « Plusieurs calques, une durée chacun », « Un groupe de calques »): where it starts and how far it may go, the
// frames after the « Début » reused and the missing ones added at the end, a still project animated, several layers
// given the same steps, what keeps them from evolving together.
import { describe, expect, it } from 'vitest';
import { level, redRect, top } from '../anim/motion-test-support.js';
import { framesOf } from '../anim/timeline.js';
import { FULL_PROFILE } from '../profile.js';
import { plus } from '../test-support.js';
import type { DrawDocument, Id } from '../types.js';
import { evolveBlock, evolveFor, evolveRoom, evolveStart, startMotions } from './evolve.js';
import { setLocked } from './layers.js';

const ids = (doc: DrawDocument) => framesOf(doc).map(f => f.id);
const keyFrames = (doc: DrawDocument, id: Id) => doc.layers.find(l => l.id === id)!.motion!.keys.map(k => k.frame);
const rects = (doc: DrawDocument, n: number) =>
  Array.from({ length: n }).reduce<DrawDocument>(d => plus(d, redRect(d)), doc);
const shapes = (doc: DrawDocument) => doc.layers.filter(l => l.kind === 'shape').map(l => l.id);
const still = (n: number) => rects({ ...level(1).doc, timeline: null, layers: [] }, n); // 800 × 800
function done(r: ReturnType<typeof evolveFor>) {
  if (!r.ok) throw new Error(r.refusal.kind);
  return r;
}

describe('« Faire évoluer » for a length', () => {
  it('starts on the current frame, at its delay; a still project at the profile’s; its room, the « Début » counted', () => {
    const { doc, f } = level(10, d => redRect(d));
    const start = evolveStart(doc, f[3], FULL_PROFILE)!;
    expect(start).toEqual({ from: 3, after: 6, ms: 100, still: false });
    expect(evolveRoom(doc, start, 100, FULL_PROFILE)).toBe(1 + 6 + 140); // 150 frames at most
    expect(evolveStart(doc, 'nope', FULL_PROFILE)).toBeNull();
    const s = evolveStart(still(1), null, FULL_PROFILE)!;
    expect(s).toEqual({ from: 0, after: 0, ms: 100, still: true });
    expect(evolveRoom(still(1), s, 100, FULL_PROFILE)).toBe(150);
    expect(evolveRoom(still(1), s, 40, FULL_PROFILE)).toBe(150); // 6 s at 25 per second: the 150 frames hold
    expect(evolveRoom(doc, start, 200, FULL_PROFILE)).toBe(1 + 6 + 95); // 19 s left at 200 ms
  });

  it('a still project becomes animated with the frames asked: no animated layer, « Début » first, « Fin » last', () => {
    const doc = still(1);
    const r = done(evolveFor(doc, shapes(doc), null, 15, 100, 'smooth', FULL_PROFILE));
    const all = ids(r.doc);
    expect(all).toHaveLength(15);
    expect(framesOf(r.doc).every(x => x.ms === 100)).toBe(true);
    expect(r.doc.layers.map(l => l.kind)).toEqual(['shape']);
    expect(keyFrames(r.doc, top(doc).id)).toEqual([all[0], all[14]]);
    expect(r.end).toBe(all[14]);
    const fast = done(evolveFor(doc, shapes(doc), null, 25, 40, 'smooth', FULL_PROFILE));
    expect(framesOf(fast.doc).map(x => x.ms)).toEqual(Array(25).fill(40)); // 1 s at 25 per second
  });

  it('reuses the frames after the « Début », their delays kept; adds at the end only what runs past, at the rate chosen', () => {
    const { doc: d0, f } = level(10, d => redRect(d));
    const doc = { ...d0, timeline: { frames: framesOf(d0).map((x, i) => (i === 7 ? { ...x, ms: 70 } : x)) } };
    const id = top(doc).id;
    const inside = done(evolveFor(doc, [id], f[2], 5, 100, 'smooth', FULL_PROFILE));
    expect(ids(inside.doc)).toEqual(f);
    expect(keyFrames(inside.doc, id)).toEqual([f[2], f[6]]);
    const past = done(evolveFor(doc, [id], f[7], 6, 40, 'smooth', FULL_PROFILE));
    const all = framesOf(past.doc);
    expect(all).toHaveLength(13);
    expect(all.slice(0, 10)).toEqual(framesOf(doc)); // the frames reused keep their delays (frame 8: 70 ms)
    expect(all.slice(10).map(x => x.ms)).toEqual([40, 40, 40]);
    expect(keyFrames(past.doc, id)).toEqual([f[7], all[12].id]);
    // the animated layer's added cells hold its last one
    const anim = past.doc.layers.find(l => l.kind === 'frames');
    expect(anim?.kind === 'frames' && anim.cells[all[12].id]).toBe(anim?.kind === 'frames' && anim.cells[f[9]]);
  });

  it('three layers in turn, a length each: frames added only when the evolution runs past the timeline', () => {
    let doc = still(3);
    const [a, b, c] = shapes(doc);
    let r = done(evolveFor(doc, [a], null, 10, 100, 'smooth', FULL_PROFILE));
    doc = r.doc;
    r = done(evolveFor(doc, [b], r.end, 5, 100, 'smooth', FULL_PROFILE)); // from the Fin, frame 10: 4 more
    doc = r.doc;
    expect(ids(doc)).toHaveLength(14);
    r = done(evolveFor(doc, [c], ids(doc)[0], 5, 100, 'smooth', FULL_PROFILE)); // from frame 1: none
    const all = ids(r.doc);
    expect(all).toHaveLength(14);
    expect([a, b, c].map(id => keyFrames(r.doc, id))).toEqual([
      [all[0], all[9]],
      [all[9], all[13]],
      [all[0], all[4]],
    ]);
  });

  it('a group: every layer the same « Début » and « Fin », in one result; refused past the limits; < 2: nothing', () => {
    const { doc: d0, f } = level(10, d => redRect(d));
    const doc = rects(d0, 1);
    const both = shapes(doc);
    const r = done(evolveFor(doc, both, f[0], 10, 100, 'smooth', FULL_PROFILE));
    expect(both.map(id => keyFrames(r.doc, id))).toEqual([
      [f[0], f[9]],
      [f[0], f[9]],
    ]);
    expect(done(startMotions(doc, both, f[1], f[4], 'linear', FULL_PROFILE)).end).toBe(f[4]);
    expect(evolveFor(doc, both, f[9], 200, 100, 'smooth', FULL_PROFILE)).toMatchObject({
      ok: false,
      refusal: { kind: 'frames' },
    });
    expect(evolveFor(doc, both, f[0], 1, 100, 'smooth', FULL_PROFILE)).toMatchObject({ ok: true, doc, end: null });
  });

  it('what keeps a group from evolving: the first layer locked or evolving, named; then nothing changes', () => {
    const { doc: d0, f } = level(10, d => redRect(d));
    const doc = rects(d0, 2);
    const [a, b, c] = shapes(doc);
    expect(evolveBlock(doc, [a, b, c])).toBeNull();
    const locked = setLocked(doc, b, true);
    const name = locked.layers.find(l => l.id === b)!.name;
    expect(evolveBlock(locked, [a, b, c])).toEqual({ id: b, name, why: 'locked' });
    expect(evolveFor(locked, [a, b, c], f[0], 10, 100, 'smooth', FULL_PROFILE)).toMatchObject({
      doc: locked,
      end: null,
    });
    const moving = done(evolveFor(doc, [c], f[0], 10, 100, 'smooth', FULL_PROFILE)).doc;
    expect(evolveBlock(moving, [a, b, c])?.why).toBe('evolving');
    expect(startMotions(moving, [a, c], f[0], f[9], 'smooth', FULL_PROFILE)).toMatchObject({ doc: moving, end: null });
  });
});
