// The steps when the frame list changes (add-draw-motion task 3.9; spec « Évolution : la frise change »): sliding
// inward, an evolution stopped at one step, Inverser played exactly backwards, Aller-retour's return, frames
// duplicated or added between two steps interpolated, a still project keeping the state.
import { describe, expect, it } from 'vitest';
import { FULL_PROFILE } from '../profile.js';
import type { DrawDocument, Id, Layer, PoseOf } from '../types.js';
import {
  addFrame,
  boomerangFrames,
  deleteFrames,
  duplicateFrames,
  everyOtherFrame,
  keepFrames,
  reverseFrames,
} from './frames.js';
import { evolve, level, redRect, type StepSpec } from './motion-test-support.js';
import { layerAt } from './motion.js';
import { reflectsStart } from './pose.js';
import { toStill } from './still.js';
import { ids } from './test-support.js';

/** The evolving layer (the top one). */
const moving = (doc: DrawDocument): Layer => doc.layers[doc.layers.length - 1];
const keyFrames = (doc: DrawDocument) => moving(doc).motion?.keys.map(k => k.frame) ?? null;
const xs = (doc: DrawDocument) => ids(doc).map((_, i) => layerAt(doc, moving(doc), i).t.x);
const ok = <T extends object>(r: ({ ok: true; doc: DrawDocument } & T) | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r;
};

/** A rectangle going from x = 0 to x = 900 between frames `a` and `b` (Régulière unless told), turning 90°. */
function crossing(n: number, a: number, b: number, ease: 'linear' | 'in' = 'linear', middle: number[] = []) {
  return level(n, (d, f) => {
    const steps: StepSpec<'shape'>[] = [
      { frame: f[a], ease },
      ...middle.map(i => ({ frame: f[i], ease, edit: (p: PoseOf<'shape'>) => ({ ...p, t: { ...p.t, x: 450 } }) })),
      { frame: f[b], edit: p => ({ ...p, t: { ...p.t, x: 900, rotation: 90 } }) },
    ];
    return evolve({ ...redRect(d), t: { ...redRect(d).t, x: 0 } }, steps);
  });
}

describe('a step whose frame goes', () => {
  it('Supprimer l’image de la Fin: the « Fin » on frame 19 with its state; nothing lost', () => {
    const { doc, f } = crossing(20, 0, 19);
    const next = deleteFrames(doc, [f[19]]);
    expect(keyFrames(next)).toEqual([f[0], f[18]]);
    expect(layerAt(next, moving(next), 18).t.x).toBe(900);
  });

  it('the « Début » slides to the first frame after it, a middle step forward, never onto its neighbour', () => {
    const { doc, f } = crossing(10, 2, 8, 'linear', [5]);
    const next = deleteFrames(doc, [f[2], f[5], f[6]]);
    expect(keyFrames(next)).toEqual([f[3], f[7], f[8]]);
    expect(reflectsStart(moving(next))).toBe(true);
  });

  it('an evolution down to one step stops, the layer keeping that state', () => {
    const { doc, f } = crossing(10, 3, 6);
    const next = deleteFrames(doc, [f[4], f[5], f[6]]);
    expect(moving(next).motion).toBeNull();
    expect(moving(next).t.x).toBe(0);
    const end = deleteFrames(doc, [f[0], f[1], f[2], f[3], f[4], f[5]]);
    expect(keyFrames(end)).toBeNull();
    expect(moving(end).t.x).toBe(900);
  });

  it('« Une image sur deux » and « Garder seulement » keep the steps on frames left', () => {
    const { doc, f } = crossing(10, 1, 9);
    expect(keyFrames(everyOtherFrame(doc, f, FULL_PROFILE))).toEqual([f[2], f[8]]);
    expect(keyFrames(keepFrames(doc, f.slice(0, 5)))).toEqual([f[1], f[4]]);
  });

  it('two steps sliding onto one frame: the evolution stops there, keeping what that frame showed; a still project keeps it', () => {
    const { doc, f } = crossing(3, 0, 2);
    const one = deleteFrames(doc, [f[0], f[2]]);
    const withoutAnim = { ...one, layers: one.layers.filter(l => l.kind !== 'frames') };
    const still = toStill(withoutAnim);
    expect(still.timeline).toBeNull();
    expect(moving(still)).toMatchObject({ motion: null });
    expect(moving(still).t.x).toBe(layerAt(doc, moving(doc), 1).t.x);
    expect(moving(still).t.x).toBe(450);
  });
});

describe('frames reordered or added', () => {
  it('Inverser plays the evolution exactly backwards: direction turned over, Accélère ↔ Ralentit', () => {
    const { doc, f } = crossing(10, 0, 9, 'in');
    const next = reverseFrames(doc, f);
    const [a, b] = moving(next).motion!.keys;
    expect([a.frame, b.frame]).toEqual([f[9], f[0]]);
    expect([a.ease, a.spin, a.turns]).toEqual(['out', 'ccw', 0]);
    expect(reflectsStart(moving(next))).toBe(true);
    const before = ids(doc).map((_, i) => layerAt(doc, moving(doc), i).t);
    const after = ids(next).map((_, i) => layerAt(next, moving(next), i).t);
    after.forEach((t, i) => {
      expect(t.x).toBeCloseTo(before[9 - i].x, 6);
      expect(t.rotation).toBeCloseTo(before[9 - i].rotation, 6);
    });
  });

  it('Dupliquer and « Ajouter une image »: between two steps interpolated, after the « Fin » held', () => {
    const { doc, f } = crossing(6, 0, 4);
    const dup = ok(duplicateFrames(doc, [f[1]], FULL_PROFILE));
    expect(xs(dup.doc)).toEqual([0, 180, 360, 540, 720, 900, 900].map(x => expect.closeTo(x, 6)));
    const added = ok(addFrame(doc, f[5], FULL_PROFILE));
    expect(xs(added.doc).slice(-2)).toEqual([900, 900]);
    expect(keyFrames(dup.doc)).toEqual(keyFrames(doc));
  });

  it('Aller-retour d’un ballon: 1 → 10 played back makes 18 frames, the balloon back near its start at the end', () => {
    const { doc, f } = crossing(10, 0, 9);
    const r = ok(boomerangFrames(doc, f, FULL_PROFILE));
    expect(ids(r.doc)).toHaveLength(18);
    const x = xs(r.doc);
    for (let k = 0; k < 8; k++) expect(x[10 + k]).toBeCloseTo(xs(doc)[8 - k], 6); // each copy as its original
    expect(x[17]).toBeCloseTo(100, 6);
    const keys = moving(r.doc).motion!.keys;
    expect(keys).toHaveLength(3);
    expect(keys[1]).toMatchObject({ spin: 'ccw', turns: 0 });
    const rot = ids(r.doc).map((_, i) => layerAt(r.doc, moving(r.doc), i).t.rotation);
    expect(rot[17]).toBeCloseTo(10, 6);
  });

  it('Aller-retour on a part of the evolution: the copies and the frames after them keep their originals’ states', () => {
    const { doc, f } = crossing(20, 0, 19);
    const r = ok(boomerangFrames(doc, f.slice(0, 6), FULL_PROFILE));
    const was = xs(doc);
    const x = xs(r.doc);
    expect(x).toHaveLength(25); // 0 1 2 3 4 5, then 4 3 2 1 0, then 6 … 19
    for (let i = 0; i <= 5; i++) expect(x[i]).toBeCloseTo(was[i], 6);
    for (let k = 0; k < 5; k++) expect(x[6 + k]).toBeCloseTo(was[4 - k], 6);
    for (let i = 6; i < 20; i++) expect(x[i + 5]).toBeCloseTo(was[i], 6);
    expect(moving(r.doc).motion!.keys).toHaveLength(5); // Début, the turn, the last copy, the frame after, Fin
  });

  it('Aller-retour without a step in the selection: the copies are interpolated like any frame', () => {
    const { doc, f } = crossing(10, 0, 9);
    const r = ok(boomerangFrames(doc, f.slice(3, 6), FULL_PROFILE));
    expect(keyFrames(r.doc)).toEqual(keyFrames(doc));
  });

  it('Aller-retour is refused beyond 8 steps', () => {
    const { doc, f } = level(12, (d, ids: Id[]) =>
      evolve(
        redRect(d),
        [0, 1, 2, 3, 4, 5, 6].map(i => ({ frame: ids[i], edit: p => ({ ...p, opacity: i % 2 ? 0.5 : 1 }) })),
      ),
    );
    expect(boomerangFrames(doc, f.slice(0, 7), FULL_PROFILE)).toEqual({
      ok: false,
      refusal: { kind: 'steps', limit: 8 },
    });
  });
});
