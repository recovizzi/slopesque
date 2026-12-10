// The evolution's one ease through its operations (add-draw-motion decision 37): choosing an ease gives it to every
// step; a passage's direction and turns stay its own; the steps an operation adds take the evolution's ease
// (putStep, « Enchaîner », « Aller-retour »); « Supprimer l'étape » of the « Début » keeps it; Inverser mirrors it.
import { describe, expect, it } from 'vitest';
import { boomerangFrames, reverseFrames } from '../anim/frames.js';
import { putStep } from '../anim/frame-step.js';
import { evolve, level, redRect, top } from '../anim/motion-test-support.js';
import { ids } from '../anim/test-support.js';
import { FULL_PROFILE } from '../profile.js';
import type { DrawDocument, Ease } from '../types.js';
import { chainMotion } from './chain.js';
import { removeStep, setPassage } from './motion.js';

const eases = (doc: DrawDocument) => top(doc).motion!.keys.map(k => k.ease);

/** A rectangle through three steps (frames 1, 6, 11 of 12), its passages eased `a` then `b` (a stored evolution). */
const mixed = (a: Ease = 'out', b: Ease = 'back') =>
  level(12, (d, f) =>
    evolve(redRect(d), [
      { frame: f[0], ease: a, spin: 'ccw', turns: 1 },
      { frame: f[5], ease: b, edit: p => ({ ...p, t: { ...p.t, x: 400 } }) },
      { frame: f[10], ease: b, edit: p => ({ ...p, t: { ...p.t, x: 800 } }) },
    ]),
  );

describe('the evolution’s ease', () => {
  it('chosen on any passage, it goes to every step; the direction and turns stay the passage’s', () => {
    const { doc } = mixed();
    const id = top(doc).id;
    const next = setPassage(doc, id, 1, { ease: 'in' });
    expect(eases(next)).toEqual(['in', 'in', 'in']);
    expect(top(next).motion!.keys[0]).toMatchObject({ spin: 'ccw', turns: 1 });
    expect(setPassage(next, id, 0, { ease: 'in' })).toBe(next);
    const spun = setPassage(next, id, 1, { spin: 'ccw', turns: 2 });
    expect(top(spun).motion!.keys.map(k => [k.spin, k.turns])).toEqual([
      ['ccw', 1],
      ['ccw', 2],
      ['cw', 0],
    ]);
  });

  it('the steps an operation adds take it: a step put, after the Fin, « Enchaîner », « Aller-retour »', () => {
    const { doc } = mixed();
    for (const index of [3, 11]) {
      const put = putStep(doc, top(doc), index);
      if (!put || put === 'full') throw new Error('no step');
      expect(put.motion.keys[put.step].ease).toBe('out');
    }
    const chained = chainMotion(doc, top(doc).id, 1, FULL_PROFILE);
    if (!chained.ok) throw new Error('refused');
    expect(eases(chained.doc).slice(2)).toEqual(['out', 'out']);
    const back = boomerangFrames(doc, ids(doc).slice(0, 8), FULL_PROFILE);
    if (!back.ok) throw new Error('refused');
    expect(new Set(eases(back.doc))).toEqual(new Set(['out']));
  });

  it('« Supprimer l’étape » of the Début keeps it', () => {
    const { doc } = mixed();
    expect(eases(removeStep(doc, top(doc).id, 0))).toEqual(['out', 'out']);
  });

  it('Inverser of the whole evolution mirrors it on every step (Accélère ↔ Ralentit)', () => {
    const { doc } = mixed('in', 'in');
    const next = reverseFrames(doc, ids(doc));
    expect(eases(next)).toEqual(['out', 'out', 'out']);
  });
});
