// A step put on a frame of an evolution that is not one of its steps (openspec add-draw-motion, decision 31; spec
// « Évolution : modifier entre deux étapes »), holding the layer's state there — what an edit on that frame then
// changes (frame-edit.ts) —, the steps already there unchanged. Between two steps the passage cut becomes two: both
// keep its ease, and its travel (rotation.ts) is shared by the angle reached there, each half's direction and turns
// read from its share, so that the frame shows what it showed and the frames around it move only as much as the ease
// played on each half allows (none with « Régulière »). Before the « Début » or after the « Fin », the step is the
// new « Début » (the passage to the old one: its ease and direction, no turn) or the new « Fin » (the old « Fin »'s
// passage: the one before it's ease and direction, no turn), and the layer's span covers it.
import { MAX_KEYS } from '../schema/motion.js';
import type { DrawDocument, Layer, Motion, MotionKey, TextMode } from '../types.js';
import { preparePaths } from './match.js';
import { passageAt, poseAt, stepIndices, type MotionOptions } from './motion.js';
import { vectorPose } from './pose.js';
import { mod360, passageOf, passageTravel } from './rotation.js';
import { coverSpan, framesOf } from './timeline.js';

/** The evolution with a step on frame `index`, and that step's rank; `full`: 8 steps already (the refusal `steps`);
 *  null: the frame is already a step, or the layer does not evolve there. */
export type StepPut = { motion: Motion; step: number } | 'full' | null;

/** The layer's evolution with a step put on frame `index` (see the head comment). */
export function putStep(view: DrawDocument, layer: Layer, index: number, o: MotionOptions = {}): StepPut {
  const keys = layer.motion?.keys;
  const at = stepIndices(view, layer);
  const frame = framesOf(view)[index]?.id;
  if (!keys || !frame || at.includes(index) || at.some(i => i < 0)) return null;
  if (keys.length >= MAX_KEYS) return 'full';
  const last = keys.length - 1;
  if (index < at[0]) return { motion: { keys: [{ ...keys[0], frame, turns: 0 }, ...keys] }, step: 0 };
  if (index > at[last]) {
    const { ease, spin } = keys[last - 1];
    const end = { ...keys[last], ease, spin, turns: 0 };
    return { motion: { keys: [...keys.slice(0, last), end, { ...keys[last], frame }] }, step: last + 1 };
  }
  const p = passageAt(view, layer, index);
  if (!p) return null;
  const [a, b] = [keys[p.k], keys[p.k + 1]];
  const T = passageTravel(keys, p.k);
  const first = T * p.e;
  const angle = mod360(a.pose.t.rotation + first);
  const mode: TextMode = a.pose.kind === 'text' ? a.pose.mode : 'auto';
  const pose = poseAt(view, layer, index, mode, o);
  const cut: MotionKey = { ...a, ...passageOf(first, a.pose.t.rotation, angle, a.spin) };
  const put: MotionKey = {
    frame,
    pose: { ...pose, t: { ...pose.t, rotation: angle } },
    ease: a.ease,
    ...passageOf(T - first, angle, b.pose.t.rotation, a.spin),
  };
  return { motion: { keys: [...keys.slice(0, p.k), cut, put, ...keys.slice(p.k + 1)] }, step: p.k + 1 };
}

/** The layer's span stretched over its evolution's steps (a step put before the « Début » or after the « Fin »). */
export function spanOverSteps(view: DrawDocument, layer: Layer): Layer {
  const at = stepIndices(view, layer);
  return at.length && at.every(i => i >= 0) ? coverSpan(view, layer, at[0], at[at.length - 1]) : layer;
}

/** The layer's steps as vectors (a shape given a vector step: the Points tool, or a step put where it turns into
 *  another sort), drawn as they were; the two around frame `index` (null: none) made point for point as the passage
 *  mixed them (match.ts), so that a step put between them leaves its frames where they were. */
export function vectorSteps(view: DrawDocument, layer: Layer, index: number | null): MotionKey[] {
  const keys = (layer.motion?.keys ?? []).map(k => ({ ...k, pose: vectorPose(k.pose, layer.id) }));
  const p = index === null ? null : passageAt(view, layer, index);
  const [a, b] = p && p.step < 0 ? [keys[p.k], keys[p.k + 1]] : [];
  if (!p || !a || !b || a.pose.kind !== 'vector' || b.pose.kind !== 'vector') return keys;
  const { pairs, fades } = preparePaths(a.pose.items, b.pose.items);
  if (fades.length || pairs.length !== Math.max(a.pose.items.length, b.pose.items.length)) return keys;
  keys[p.k] = { ...a, pose: { ...a.pose, items: pairs.map(x => x.a) } };
  keys[p.k + 1] = { ...b, pose: { ...b.pose, items: pairs.map(x => x.b) } };
  return keys;
}
