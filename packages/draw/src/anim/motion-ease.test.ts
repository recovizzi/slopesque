// One ease for the whole evolution (add-draw-motion decision 37; spec « Évolution : un amorti pour toute
// l'évolution »): the progress of a frame is the ease on the time from the « Début » to the « Fin », each step has its
// frame's, a frame between two steps is read between theirs; putting a step on what a frame shows changes no other
// frame, with every ease; « D'un coup » holds each step; « Rebond » overshoots, never NaN; a stored evolution whose
// passages had several eases is read with the first one's.
import { describe, expect, it } from 'vitest';
import { parseDocument } from '../document.js';
import stored from '../fixtures/v2-motion-eases.json' with { type: 'json' };
import { EASES } from '../schema/motion.js';
import type { DrawDocument, Ease, Layer, Transform } from '../types.js';
import { easeAt, passageEase } from './ease.js';
import { putStep } from './frame-step.js';
import { evolve, level, redRect, top } from './motion-test-support.js';
import { layerAt, passageAt, stepIndices } from './motion.js';

/** A balloon from frame 1 to frame 21: moved, bigger, turned a turn and a quarter at the « Fin ». */
const balloon = (ease: Ease) =>
  level(21, (d, f) =>
    evolve(redRect(d), [
      { frame: f[0], ease, turns: 1 },
      {
        frame: f[20],
        ease,
        edit: p => ({ ...p, t: { ...p.t, x: 900, y: 500, scaleX: 3, scaleY: 0.5, rotation: 90 } }),
      },
    ]),
  );

/** The document with the layer's evolution replaced by the one with a step put on frame `index`. */
function withStep(doc: DrawDocument, index: number): DrawDocument {
  const put = putStep(doc, top(doc), index);
  if (!put || put === 'full') throw new Error('no step');
  return { ...doc, layers: doc.layers.map(l => (l === top(doc) ? { ...l, motion: put.motion } : l)) };
}
const shown = (doc: DrawDocument, i: number) => layerAt(doc, top(doc), i);
const close = (a: Transform, b: Transform) => {
  for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) expect(a[k]).toBeCloseTo(b[k], 6);
};

describe('one ease from the Début to the Fin', () => {
  it('two steps: the ease itself on the time, as before', () => {
    const { doc } = balloon('out');
    for (let i = 1; i < 20; i++) expect(shown(doc, i).t.x).toBeCloseTo(100 + 800 * easeAt('out', i / 20), 9);
  });

  it('Une étape au milieu, une seule courbe: nothing changes; faster in the middle, never stopping on the step', () => {
    const { doc } = balloon('smooth');
    const next = withStep(doc, 10);
    expect(stepIndices(next, top(next))).toEqual([0, 10, 20]);
    for (let i = 0; i <= 20; i++) close(shown(next, i).t, shown(doc, i).t);
    const v = Array.from({ length: 20 }, (_, i) => shown(next, i + 1).t.x - shown(next, i).t.x);
    for (let i = 1; i < 10; i++) expect(v[i]).toBeGreaterThan(v[i - 1]);
    for (let i = 11; i < 20; i++) expect(v[i]).toBeLessThan(v[i - 1]);
  });

  it('a step put on what a frame shows changes no other frame, with every ease', () => {
    for (const ease of EASES) {
      const { doc } = balloon(ease);
      const next = withStep(withStep(withStep(doc, 4), 9), 15);
      expect(stepIndices(next, top(next))).toEqual([0, 4, 9, 15, 20]);
      expect(top(next).motion!.keys.every(k => k.ease === ease)).toBe(true);
      for (let i = 0; i <= 20; i++) close(shown(next, i).t, shown(doc, i).t);
    }
  });

  it('« D’un coup » holds each step’s state until the next step’s frame (the step itself)', () => {
    const { doc, f } = level(9, (d, ids) =>
      evolve(redRect(d), [
        { frame: ids[0], ease: 'hold' },
        { frame: ids[3], edit: p => ({ ...p, t: { ...p.t, x: 400 } }) },
        { frame: ids[8], edit: p => ({ ...p, t: { ...p.t, x: 900 } }) },
      ]),
    );
    const xs = f.map((_, i) => shown(doc, i).t.x);
    expect(xs).toEqual([100, 100, 100, 400, 400, 400, 400, 400, 900]);
    expect(shown(doc, 5)).toBe(shown(doc, 3));
  });

  it('« Rebond » overshoots the Fin by about 10 % over the whole evolution, a middle step or not', () => {
    const { doc } = balloon('back');
    const next = withStep(doc, 6);
    const xs = Array.from({ length: 21 }, (_, i) => shown(next, i).t.x);
    expect(xs.every(Number.isFinite)).toBe(true);
    expect(Math.max(...xs)).toBeGreaterThan(900 + 800 * 0.08);
    expect(Math.max(...xs)).toBeLessThan(900 + 800 * 0.12);
    expect(xs[20]).toBe(900);
  });

  it('two steps at one progress: read by the time, never NaN', () => {
    // « Rebond » comes back to 1 at the end: find where it first reaches it
    let [lo, hi] = [0, 0.5];
    for (let i = 0; i < 80; i++)
      [lo, hi] = easeAt('back', (lo + hi) / 2) < 1 ? [(lo + hi) / 2, hi] : [lo, (lo + hi) / 2];
    for (const x of [0.5, 0.7, 0.9]) expect(passageEase('back', x, hi, 1)).toBeCloseTo((x - hi) / (1 - hi), 9);
    expect(passageEase('hold', 0.5, 0.2, 0.8)).toBe(0);
  });

  it('the trajectory’s passage: each frame between two steps reads its passage', () => {
    const { doc } = balloon('in');
    const next = withStep(doc, 10);
    const p = passageAt(next, top(next), 15)!;
    expect(p.k).toBe(1);
    const at = (x: number) => easeAt('in', x);
    expect(p.e).toBeCloseTo((at(0.75) - at(0.5)) / (1 - at(0.5)), 9);
  });
});

describe('a stored evolution whose passages had several eases', () => {
  const parsed = parseDocument(JSON.parse(JSON.stringify(stored)));
  if (!parsed.ok) throw new Error('not opened');
  const doc = parsed.doc;
  const ball = (d: DrawDocument): Layer => d.layers.find(l => l.id === 'ball')!;

  it('opens with the first passage’s ease (« Ralentit ») for the whole evolution, its steps and rotation kept', () => {
    const keys = ball(doc).motion!.keys;
    expect(keys.map(k => k.ease)).toEqual(['out', 'back', 'in']);
    expect(keys.map(k => [k.spin, k.turns])).toEqual([
      ['ccw', 1],
      ['cw', 0],
      ['cw', 0],
    ]);
    const allOut = { ...ball(doc), motion: { keys: keys.map(k => ({ ...k, ease: 'out' as const })) } };
    const same = { ...doc, layers: doc.layers.map(l => (l.id === 'ball' ? allOut : l)) };
    for (let i = 0; i < 13; i++) {
      const [a, b] = [layerAt(doc, ball(doc), i).t, layerAt(same, ball(same), i).t];
      close(a, b);
    }
    expect(layerAt(doc, ball(doc), 6).t).toMatchObject({ x: 400, rotation: 90 });
  });
});
