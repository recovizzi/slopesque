// The evolution as the editor shows it, pure: the banner's model (its steps, the passage where the playhead is — on the
// last step, the one arriving there —, a text's mode), the way drawn on a step (the board's border, one dot per
// frame spaced by the ease, the arc and its words, the other step's ghost at 30 %), the pastille's steps around a
// frame, the frames the GIF's palette samples in the middle of each passage, an ease's small curve.
import { FULL_PROFILE, setPassage, type DrawDocument, type Layer } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { measureText } from '../fonts/measure';
import { evolving } from '../test/levels';
import { stepsAround } from './BetweenChip';
import { easePath } from './EaseCurve';
import { evolutionOf, GHOST_OPACITY, middleFrames, stepPreview, textWords, turnWords } from './model';

const layerOf = (doc: DrawDocument, id: string): Layer => doc.layers.find(l => l.id === id)!;

/** The ballon from (100, 100) on frame 1 to (280, 100) on frame 10, the Fin turned `turn` degrees. */
function ballon(turn = 0) {
  const e = evolving(10);
  const motion = layerOf(e.doc, e.id).motion!;
  const [a, b] = motion.keys;
  const end = { ...b, pose: { ...b.pose, t: { ...b.pose.t, x: 280, rotation: turn } } };
  const keys = [{ ...a, turns: 0 }, end];
  const doc = {
    ...e.doc,
    layers: e.doc.layers.map(l => (l.id === e.id ? { ...l, motion: { ...motion, keys } } : l)),
  };
  return { ...e, doc };
}

describe('the banner’s model', () => {
  test('its steps, the one the playhead is on, the passage where it is', () => {
    const { doc, id } = ballon();
    const evo = evolutionOf(doc, 9, [id], FULL_PROFILE)!;
    expect(evo.steps.map(s => [s.word, s.on])).toEqual([
      ['Début', false],
      ['Fin', true],
    ]);
    expect(evo.step).toBe(1);
    expect(evo.k).toBe(0); // on the last step: the passage arriving there
    expect(evolutionOf(doc, 4, [id], FULL_PROFILE)?.step).toBe(-1);
    expect(evo.text).toBeNull();
    expect(evo.faded).toBe(false);
  });

  test('none: another layer chosen, two chosen, a still level, a profile without evolutions', () => {
    const { doc, id } = ballon();
    expect(evolutionOf(doc, 0, [], FULL_PROFILE)).toBeNull();
    expect(evolutionOf(doc, 0, [id, 'other'], FULL_PROFILE)).toBeNull();
    expect(evolutionOf(doc, null, [id], FULL_PROFILE)).toBeNull();
    const without = { ...FULL_PROFILE, animation: { ...FULL_PROFILE.animation!, evolution: false } };
    expect(evolutionOf(doc, 0, [id], without)).toBeNull();
  });

  test('a text’s words: « Automatique (Compteur) », « Machine à écrire »', () => {
    expect(textWords({ mode: 'auto', plays: 'count', count: true })).toBe('Automatique (Compteur)');
    expect(textWords({ mode: 'type', plays: 'type', count: false })).toBe('Machine à écrire');
  });

  test('more than a turn in words', () => {
    expect(turnWords(90)).toBeNull();
    expect(turnWords(450)).toBe('1 tour + 90°');
    expect(turnWords(-720)).toBe('2 tours');
  });
});

describe('the way on a step', () => {
  test('the board’s border, one dot per frame, the Début’s ghost at 30 %', () => {
    const { doc, id } = ballon();
    const evo = evolutionOf(doc, 9, [id], FULL_PROFILE)!;
    const p = stepPreview(doc, evo, measureText)!;
    expect(p.motion.border).toEqual({ x: 0, y: 0, w: doc.canvas.width, h: doc.canvas.height });
    expect(p.motion.path).toHaveLength(10);
    expect(p.motion.path[0].x).toBeCloseTo(100);
    expect(p.motion.path[9].x).toBeCloseTo(280);
    expect(p.ghost.t.x).toBe(100);
    expect(p.ghost.opacity).toBeCloseTo(layerOf(doc, id).opacity * GHOST_OPACITY);
    expect(p.ghost.motion).toBeNull();
    expect(p.motion.arc).toBeNull(); // no rotation
  });

  test('« Ralentit »: the dots draw closer towards the Fin', () => {
    const { doc, id } = ballon();
    const eased = setPassage(doc, id, 0, { ease: 'out' });
    const path = stepPreview(eased, evolutionOf(eased, 9, [id], FULL_PROFILE)!, measureText)!.motion.path;
    const gap = (i: number) => path[i + 1].x - path[i].x;
    expect(gap(0)).toBeGreaterThan(gap(8));
  });

  test('a turn and a quarter clockwise: the arc, its words; on the Début the Fin’s ghost', () => {
    const { doc, id } = ballon(90);
    const turned = setPassage(doc, id, 0, { turns: 1 });
    const arc = stepPreview(turned, evolutionOf(turned, 9, [id], FULL_PROFILE)!, measureText)!.motion.arc!;
    expect(arc.sweep).toBe(450);
    expect(arc.words).toBe('1 tour + 90°');
    expect(arc.radius).toBeGreaterThan(50);
    const start = stepPreview(turned, evolutionOf(turned, 0, [id], FULL_PROFILE)!, measureText)!;
    expect(start.ghost.t.x).toBe(280);
  });

  test('none between two steps', () => {
    const { doc, id } = ballon();
    expect(stepPreview(doc, evolutionOf(doc, 4, [id], FULL_PROFILE)!, measureText)).toBeNull();
  });
});

describe('the steps around a frame (the pastille)', () => {
  test('between two: the one before and the one after; none without the evolving layer chosen', () => {
    const { doc, id } = ballon();
    expect(stepsAround(doc, [id], 4)).toEqual({ layer: id, n: 2, before: 0, after: 1 });
    expect(stepsAround(doc, [], 4)).toBeNull();
  });
});

describe('the GIF’s palette', () => {
  test('the middle frame of each passage of more than one frame', () => {
    const { doc, frames } = ballon();
    expect(middleFrames(doc)).toEqual([frames[5]]);
  });
});

describe('an ease’s curve', () => {
  test('a Bézier from the bottom left to the top right; « D’un coup » a step', () => {
    expect(easePath('linear')).toMatch(/^M1 12 C.* 19 4$/);
    expect(easePath('hold')).toBe('M1 12 H16 V4 H19');
  });
});
