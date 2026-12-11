// Repairing an evolving layer that no longer reflects its first step (add-draw-motion decision 40; the documents the
// earlier build saved: reflect-repair.test.ts): the « Début » étape takes the layer, nothing else is touched.
import { describe, expect, it } from 'vitest';
import { comp, evolving } from '../levels/test-support.js';
import { rect } from '../test-support.js';
import type { DrawDocument, Layer, Motion, TextLayer } from '../types.js';
import { poseOf, reflectsStart } from './pose.js';
import { repairDocument } from './repair.js';
import { animated, ids, withText } from './test-support.js';

const doc4 = animated(4);
const [a, , c, d] = ids(doc4);
const at = (...layers: Layer[]): DrawDocument => ({ ...doc4, layers: [...doc4.layers, ...layers] });
const top = (doc: DrawDocument) => doc.layers.at(-1)!;
/** `l` edited without its « Début » étape (an edit written to the layer only). */
const unsettled = <L extends Layer>(l: L, edit: (l: L) => L): L => ({ ...edit(l), motion: l.motion });

describe('repairDocument', () => {
  it('gives back a sound document as it is', () => {
    const doc = at(evolving(rect(doc4), a, c, { x: 500 }), rect(doc4, 300, 300));
    expect(repairDocument(doc)).toBe(doc);
  });

  it('sets the Début étape to the layer; the layer, the other étapes and the other layers kept', () => {
    const l = evolving(rect(doc4), a, c, { x: 500 });
    const other = rect(doc4, 300, 300);
    const doc = at(
      other,
      unsettled(l, x => ({ ...x, t: { ...x.t, y: 160 }, opacity: 0.5 })),
    );
    const out = repairDocument(doc);
    const now = top(out);
    expect(reflectsStart(now)).toBe(true);
    expect({ ...now, motion: null }).toEqual({ ...top(doc), motion: null });
    expect(now.motion!.keys[0]).toEqual({ ...l.motion!.keys[0], pose: poseOf(top(doc)) });
    expect(now.motion!.keys[1]).toBe(l.motion!.keys[1]);
    expect(out.layers.slice(0, -1)).toEqual(doc.layers.slice(0, -1));
    expect(out.layers.at(-2)).toBe(other);
  });

  it('a turn read by its shortest way, the passage leaving the Début travelling that much less', () => {
    const l = evolving(rect(doc4), a, c, { rotation: 90 });
    const turnedBack = repairDocument(at(unsettled(l, x => ({ ...x, t: { ...x.t, rotation: 350 } }))));
    expect(top(turnedBack).motion!.keys.map(k => [k.pose.t.rotation, k.spin, k.turns])).toEqual([
      [350, 'cw', 0],
      [90, 'cw', 0],
    ]);
    const past = repairDocument(at(unsettled(l, x => ({ ...x, t: { ...x.t, rotation: 120 } }))));
    expect(top(past).motion!.keys.map(k => [k.pose.t.rotation, k.spin])).toEqual([
      [120, 'ccw'],
      [90, 'cw'],
    ]);
  });

  it('a text keeps its étape’s mode', () => {
    const text = top(withText(doc4)) as TextLayer;
    const l = evolving(text, a, c, { x: 600 });
    const motion: Motion = { keys: l.motion!.keys.map(k => ({ ...k, pose: { ...k.pose, mode: 'type' as const } })) };
    const out = top(repairDocument(at(unsettled({ ...l, motion }, x => ({ ...x, text: 'MDR' })))));
    expect(out.motion!.keys[0].pose).toMatchObject({ kind: 'text', text: 'MDR', mode: 'type' });
    expect(reflectsStart(out)).toBe(true);
  });

  it('inside a composition, at its own level; the composition kept around it', () => {
    const inner = comp(doc4, [], 4);
    const [f0, , f2] = inner.timeline.frames.map(f => f.id);
    const l = evolving(rect(doc4), f0, f2, { x: 500 });
    const box = { ...inner, layers: [unsettled(l, x => ({ ...x, t: { ...x.t, x: 40 } }))] };
    const out = top(repairDocument(at(box)));
    if (out.kind !== 'comp') throw new Error('comp');
    expect(out.motion).toBe(box.motion);
    expect(out.timeline).toBe(box.timeline);
    expect(out.layers[0].motion!.keys[0].pose.t.x).toBe(40);
  });

  it('leaves what it cannot repair: steps of two kinds, a step off the frames', () => {
    const l = evolving(rect(doc4), a, d, { x: 500 });
    const moved = unsettled(l, x => ({ ...x, t: { ...x.t, x: 1 } }));
    const [k0, k1] = l.motion!.keys;
    const mixed = { ...moved, motion: { keys: [k0, { ...k1, pose: { kind: 'ink' as const, t: l.t, opacity: 1 } }] } };
    expect(top(repairDocument(at(mixed)))).toBe(mixed);
    const lost = { ...moved, motion: { keys: [k0, { ...k1, frame: 'nowhere' }] } };
    expect(top(repairDocument(at(lost)))).toBe(lost);
    const still = { ...doc4, timeline: null, layers: [moved] };
    expect(repairDocument(still)).toBe(still);
  });
});
