// The operations of an evolution (add-draw-motion task 3.7; spec « Évolution : faire évoluer un calque », « le
// bandeau et les étapes »): « Faire évoluer » (a still project animated), « Ajouter des images », a passage's options,
// a step dragged, « Supprimer l'évolution », the reflection of the « Début ».
import { describe, expect, it } from 'vitest';
import { layerAt } from '../anim/motion.js';
import { evolve, level, redRect, scoreText, top } from '../anim/motion-test-support.js';
import { poseOf, reflectsStart, vectorPose, withMotion } from '../anim/pose.js';
import { framesOf } from '../anim/timeline.js';
import { parseDocument } from '../document.js';
import { FULL_PROFILE, type EditorProfile } from '../profile.js';
import { plus } from '../test-support.js';
import type { DrawDocument, Layer, ShapeLayer, TextLayer } from '../types.js';
import { setLocked } from './layers.js';
import {
  addMotionFrames,
  framesThatFit,
  motionBounds,
  motionCoverage,
  moveStep,
  setPassage,
  startMotion,
  stopMotion,
} from './motion.js';

const rectLevel = (n = 20) => level(n, d => redRect(d));
const keysOf = (doc: DrawDocument) => top(doc).motion!.keys;
function started(doc: DrawDocument, from: string | null, to: string | null, profile: EditorProfile = FULL_PROFILE) {
  const r = startMotion(doc, top(doc).id, from, to, 'smooth', profile);
  if (!r.ok) throw new Error(r.refusal.kind);
  return r;
}

describe('« Faire évoluer »', () => {
  it('gives two steps at the layer’s state, a copy for the « Fin », the ease asked, clockwise, no turn', () => {
    const { doc, f } = rectLevel();
    const r = started(doc, f[0], f[19]);
    expect(r.end).toBe(f[19]);
    const [a, b] = keysOf(r.doc);
    expect(a).toMatchObject({ frame: f[0], ease: 'smooth', spin: 'cw', turns: 0 });
    expect(b.frame).toBe(f[19]);
    expect(b.pose).toEqual(poseOf(top(doc)));
    expect(reflectsStart(top(r.doc))).toBe(true);
    expect(parseDocument(JSON.parse(JSON.stringify(r.doc))).ok).toBe(true);
  });

  it('makes the layer visible all its evolution: its span covers « Début » → « Fin », on every frame unchanged', () => {
    const { doc, f } = rectLevel(10);
    const id = top(doc).id;
    const spanned = (span: Layer['span']) => ({
      ...doc,
      layers: doc.layers.map(l => (l.id === id ? { ...l, span } : l)),
    });
    expect(top(started(spanned({ from: f[0], to: f[0] }), f[0], f[9]).doc).span).toEqual({ from: f[0], to: f[9] });
    expect(top(started(spanned({ from: f[2], to: f[4] }), f[3], f[7]).doc).span).toEqual({ from: f[2], to: f[7] });
    expect(top(started(spanned({ empty: true }), f[3], f[7]).doc).span).toEqual({ from: f[3], to: f[7] });
    expect(top(started(spanned(null), f[3], f[7]).doc).span).toBeNull();
  });

  it('a still project becomes animated first: 1 s of 10 frames, no animated layer, « Début » first, « Fin » last', () => {
    const still: DrawDocument = { ...level(1).doc, timeline: null, layers: [] }; // 800 × 800: an animation's side
    const doc = plus(still, redRect(still));
    const r = started(doc, null, null);
    const frames = framesOf(r.doc);
    expect(frames).toHaveLength(10);
    expect(frames.every(x => x.ms === 100)).toBe(true);
    expect(r.doc.layers.map(l => l.kind)).toEqual(['shape']);
    expect(keysOf(r.doc).map(k => k.frame)).toEqual([frames[0].id, frames[9].id]);
    expect(r.end).toBe(frames[9].id);
  });

  it('is refused without evolutions in the profile; a locked layer, a backward span, an evolving layer: nothing', () => {
    const { doc, f } = rectLevel();
    const off: EditorProfile = { ...FULL_PROFILE, animation: { ...FULL_PROFILE.animation!, evolution: false } };
    expect(startMotion(doc, top(doc).id, f[0], f[5], 'linear', off)).toEqual({
      ok: false,
      refusal: { kind: 'animation' },
    });
    expect(started(setLocked(doc, top(doc).id, true), f[0], f[5]).doc).toEqual(setLocked(doc, top(doc).id, true));
    expect(started(doc, f[5], f[5]).doc).toBe(doc);
    expect(started(doc, f[6], f[5]).end).toBeNull();
    const once = started(doc, f[0], f[5]).doc;
    expect(started(once, f[0], f[9]).doc).toBe(once);
  });

  it('puts the « Début » on the current frame or the selection’s first, the « Fin » on its last or the span’s', () => {
    const { doc, f } = rectLevel(10);
    const id = top(doc).id;
    expect(motionBounds(doc, id, f[2], [f[4], f[7], f[5]])).toEqual({ from: f[4], to: f[7] });
    expect(motionBounds(doc, id, f[2], [f[2]])).toEqual({ from: f[2], to: f[9] });
    const spanned = {
      ...doc,
      layers: doc.layers.map(l => (l.id === id ? { ...l, span: { from: f[1], to: f[6] } } : l)),
    };
    expect(motionBounds(spanned, id, f[2], [])).toEqual({ from: f[2], to: f[6] });
    expect(motionBounds(doc, id, f[7], [])).toEqual({ from: f[7], to: f[9] });
    expect(motionCoverage(doc, f[3], f[4])).toBe(2);
  });

  it('reuses the existing frames when the current frame leaves fewer than 3 up to the « Fin »: the span, else all', () => {
    const { doc, f } = rectLevel(10);
    const id = top(doc).id;
    const spanned = (span: Layer['span']) => ({
      ...doc,
      layers: doc.layers.map(l => (l.id === id ? { ...l, span } : l)),
    });
    expect(motionBounds(doc, id, f[9], [])).toEqual({ from: f[0], to: f[9] });
    expect(motionBounds(doc, id, f[8], [f[8]])).toEqual({ from: f[0], to: f[9] });
    expect(motionBounds(spanned({ from: f[1], to: f[6] }), id, f[6], [])).toEqual({ from: f[1], to: f[6] });
    expect(motionBounds(spanned({ from: f[0], to: f[0] }), id, f[9], [])).toEqual({ from: f[0], to: f[9] });
    expect(motionBounds(spanned({ empty: true }), id, f[9], [])).toEqual({ from: f[0], to: f[9] });
    // the strip's selection is the user's choice, even of two frames; a timeline of two frames has nothing to reuse
    expect(motionBounds(doc, id, f[9], [f[3], f[4]])).toEqual({ from: f[3], to: f[4] });
    const two = rectLevel(2);
    expect(motionBounds(two.doc, top(two.doc).id, two.f[0], [])).toEqual({ from: two.f[0], to: two.f[1] });
    expect(motionBounds(two.doc, top(two.doc).id, two.f[1], [])).toBeNull();
  });

  it('three layers made to evolve in turn: the still project gets its 10 frames once, the others reuse them', () => {
    const still: DrawDocument = { ...level(1).doc, timeline: null, layers: [] };
    const doc = [0, 1, 2].reduce(d => plus(d, redRect(d)), still);
    const ids = doc.layers.map(l => l.id);
    let d = doc;
    let at: string | null = null;
    for (const id of ids) {
      const b = at ? motionBounds(d, id, at, [at]) : null;
      const r = startMotion(d, id, b?.from ?? null, b?.to ?? null, 'smooth', FULL_PROFILE);
      if (!r.ok || !r.end) throw new Error('not started');
      [d, at] = [r.doc, r.end];
    }
    const frames = framesOf(d).map(x => x.id);
    expect(frames).toHaveLength(10);
    for (const l of d.layers) expect(l.motion!.keys.map(k => k.frame)).toEqual([frames[0], frames[9]]);
  });

  it('Trop peu d’images: on frames 4 → 5, « Ajouter des images » at 10 per second makes it cover 10 frames', () => {
    const { doc, f } = rectLevel(8);
    expect(motionCoverage(doc, f[3], f[4])).toBeLessThan(3);
    const added = addMotionFrames(doc, f[3], 9, 100, FULL_PROFILE);
    if (!added.ok) throw new Error('refused');
    expect(framesOf(added.doc)).toHaveLength(17);
    const r = started(added.doc, f[3], added.ids.at(-1)!);
    expect(motionCoverage(r.doc, f[3], r.end!)).toBe(10);
    // the animated layer's new cells are linked to the « Début »'s
    const anim = r.doc.layers.find(l => l.kind === 'frames');
    expect(anim?.kind === 'frames' && anim.cells[added.ids[0]]).toBe(anim?.kind === 'frames' && anim.cells[f[3]]);
  });

  it('« Ajouter des images » is refused beyond the timeline’s limits, and says how many fit', () => {
    const { doc, f } = rectLevel(140);
    expect(framesThatFit(doc, 100, FULL_PROFILE)).toBe(10);
    expect(framesThatFit(doc, 40, FULL_PROFILE)).toBe(10);
    expect(addMotionFrames(doc, f[3], 25, 40, FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'frames', limit: 150, count: 165 },
    });
    expect(addMotionFrames(doc, 'nope', 3, 100, FULL_PROFILE)).toMatchObject({ ok: true, doc, ids: [] });
  });
});

describe('the steps and their passages', () => {
  const moving = () => {
    const { doc, f } = rectLevel();
    return { doc: started(doc, f[0], f[19]).doc, f };
  };

  it('sets a passage’s ease, direction, turns (0 to 20) and a text’s mode', () => {
    const { doc } = moving();
    const id = top(doc).id;
    const next = setPassage(doc, id, 0, { ease: 'out', spin: 'ccw', turns: 40 });
    expect(keysOf(next)[0]).toMatchObject({ ease: 'out', spin: 'ccw', turns: 20 });
    expect(setPassage(next, id, 0, { ease: 'out' })).toBe(next);
    expect(setPassage(next, id, 7, { ease: 'in' })).toBe(next);
    const t = level(5, (d, f) => evolve(scoreText(d), [{ frame: f[0] }, { frame: f[4] }])).doc;
    const typed = setPassage(t, top(t).id, 0, { mode: 'scramble' });
    expect(keysOf(typed)[0].pose).toMatchObject({ kind: 'text', mode: 'scramble' });
  });

  it('Déplacer une étape: the « Fin » dragged from 20 to 15 arrives there and holds until 20', () => {
    const { doc, f } = moving();
    const id = top(doc).id;
    const moved = setPassage(doc, id, 0, {});
    const end = { ...keysOf(moved)[1], pose: { ...keysOf(moved)[1].pose, t: { ...keysOf(moved)[1].pose.t, x: 900 } } };
    const withEnd = {
      ...moved,
      layers: moved.layers.map(l => (l.id === id ? { ...l, motion: { keys: [keysOf(moved)[0], end] } } : l)),
    };
    const next = moveStep(withEnd, id, 1, f[14]);
    expect(keysOf(next)[1].frame).toBe(f[14]);
    expect(layerAt(next, top(next), 14).t.x).toBe(900);
    expect(layerAt(next, top(next), 19)).toBe(layerAt(next, top(next), 14));
    // kept strictly between its neighbours
    expect(keysOf(moveStep(withEnd, id, 0, f[19]))[0].frame).toBe(f[18]);
    expect(moveStep(withEnd, id, 1, f[19])).toBe(withEnd);
  });

  it('« Supprimer l’évolution » keeps the state of the frame', () => {
    const { doc, f } = level(10, (d, ids) =>
      evolve(redRect(d), [{ frame: ids[0] }, { frame: ids[9], edit: p => ({ ...p, t: { ...p.t, x: 1000 } }) }]),
    );
    const next = stopMotion(doc, top(doc).id, 5);
    expect(top(next).motion).toBeNull();
    expect(top(next).t.x).toBeCloseTo(100 + (900 * 5) / 9, 9);
    expect(stopMotion(next, top(next).id, 3)).toBe(next);
    const typed = level(10, (d, ids) =>
      evolve(scoreText(d, 'Bonjour'), [
        { frame: ids[0] },
        { frame: ids[9], edit: p => ({ ...p, text: 'Bonjour Léa' }) },
      ]),
    ).doc;
    const half = top(stopMotion(typed, top(typed).id, 5)) as TextLayer;
    expect(half.text.startsWith('Bonjour')).toBe(true);
    expect(half.text.length).toBeLessThan('Bonjour Léa'.length);
    expect(f).toHaveLength(10);
  });

  it('withMotion writes the steps and the reflection of the « Début », a shape made a vector by its steps', () => {
    const { doc, f } = level(3, d => redRect(d));
    const l = top(doc) as ShapeLayer;
    const pose = vectorPose({ ...poseOf(l), opacity: 0.5 }, l.id);
    const v: Layer = withMotion(l, {
      keys: [0, 2].map(i => ({ frame: f[i], pose, ease: 'linear', spin: 'cw', turns: 0 })),
    });
    expect(v).toMatchObject({ kind: 'vector', opacity: 0.5, id: l.id, name: l.name });
    expect(reflectsStart(v)).toBe(true);
    expect(withMotion(v, null).motion).toBeNull();
    // a vector given shape steps back (a copy made where the shape was on its way to another sort) is a shape again
    const back = withMotion(v, { keys: v.motion!.keys.map(k => ({ ...k, pose: poseOf(l) })) });
    expect(back).toMatchObject({ kind: 'shape', shape: l.shape, w: l.w, fill: l.fill, id: l.id });
    expect(reflectsStart(back)).toBe(true);
    expect(withMotion(l, null)).toBe(l);
  });
});
