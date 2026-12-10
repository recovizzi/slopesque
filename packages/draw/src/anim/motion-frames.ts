// The steps of an evolution when the frame list changes (openspec add-draw-motion, design.md § 6.3; every action of
// the strip goes through `reshape`). A step whose frame goes SLIDES INWARD (the rule of a span's bounds), onto the
// nearest frame left on its neighbour's side — the first after it for the « Début » and a middle step, the last
// before it for the « Fin » — without reaching its neighbour's frame; none: it goes, with its state. An evolution down
// to one step stops (the layer keeps that state). Two consecutive steps whose order flips (Inverser) are put in order
// again and their passage keeps its options, its direction TURNED OVER; an evolution whose « Début » comes after its
// « Fin » now has its one ease MIRRORED (Accélère ↔ Ralentit): the whole evolution reversed plays exactly backwards;
// two steps that became neighbours without having been keep the first one's options. Frames inserted between two steps are interpolated by themselves (the progress is by the time), held
// after the « Fin ». « Aller-retour »: motion-boomerang.ts.
import type { Id, Layer, MotionKey, Spin } from '../types.js';
import { evolutionEase, mirrorEase, withEase } from './ease.js';
import { posed, withMotion } from './pose.js';

export const turnOver = (s: Spin): Spin => (s === 'cw' ? 'ccw' : 'cw');

/** `key` carrying the direction and turns of the passage `from` (a text's mode with them), played backwards when
 *  `back`; the ease is the evolution's (`withEase`). */
export function withOptions(key: MotionKey, from: MotionKey, back: boolean): MotionKey {
  const spin = back ? turnOver(from.spin) : from.spin;
  const pose = key.pose.kind === 'text' && from.pose.kind === 'text' ? { ...key.pose, mode: from.pose.mode } : key.pose;
  if (spin === key.spin && from.turns === key.turns && pose === key.pose) return key;
  return { ...key, spin, turns: from.turns, pose };
}

/** A step's frame on the new list: kept, or slid inward between its old neighbours (exclusive); null: none left. */
function slid(
  k: number,
  keys: readonly MotionKey[],
  oldIds: readonly Id[],
  old: ReadonlyMap<Id, number>,
  next: ReadonlyMap<Id, number>,
): Id | null {
  const frame = keys[k].frame;
  if (next.has(frame)) return frame;
  const i = old.get(frame);
  if (i === undefined) return null;
  const last = k === keys.length - 1 && k > 0;
  const bound = last ? old.get(keys[k - 1].frame) : old.get(keys[k + 1]?.frame ?? '');
  const step = last ? -1 : 1;
  const end = bound ?? (last ? -1 : oldIds.length);
  for (let j = i + step; j !== end && j >= 0 && j < oldIds.length; j += step) if (next.has(oldIds[j])) return oldIds[j];
  return null;
}

/** A layer's evolution on a new frame list (`old`, `next`: frame id → index; `oldIds`: the old order); the same layer
 *  when nothing changes. */
export function reshapeMotion(
  l: Layer,
  oldIds: readonly Id[],
  old: ReadonlyMap<Id, number>,
  next: ReadonlyMap<Id, number>,
): Layer {
  const motion = l.motion;
  if (!motion) return l;
  const keys = motion.keys;
  // slide the steps whose frame went; when two land on one frame, the later step keeps it
  const placed: { key: MotionKey; was: number }[] = [];
  keys.forEach((key, was) => {
    const frame = slid(was, keys, oldIds, old, next);
    if (frame === null) return;
    const k = frame === key.frame ? key : { ...key, frame };
    const same = placed.findIndex(p => p.key.frame === frame);
    if (same >= 0) placed.splice(same, 1);
    placed.push({ key: k, was });
  });
  if (placed.length < 2) {
    const kept = placed[0]?.key.pose;
    return { ...(kept ? posed(l, kept) : l), motion: null };
  }
  placed.sort((a, b) => next.get(a.key.frame)! - next.get(b.key.frame)!);
  // each new passage's options: its own, or those of the passage it plays backwards
  const options = placed.map(({ key, was }, i) => {
    const after = placed[i + 1];
    return after && after.was === was - 1 ? withOptions(key, keys[after.was], true) : key;
  });
  const backwards = placed[0].was > placed[placed.length - 1].was;
  const out = withEase(options, backwards ? mirrorEase(evolutionEase(motion)) : evolutionEase(motion));
  if (out.length === keys.length && out.every((k, i) => k === keys[i])) return l;
  return withMotion(l, { keys: out });
}
