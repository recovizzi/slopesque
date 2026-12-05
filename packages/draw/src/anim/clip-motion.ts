// An evolution clipped to a range of its level's frames (add-draw-motion design.md § 7, « Animer ce calque »): the
// composition's timeline is a copy of its span's frames only, so a step outside it is replaced by a step at the
// range's bound, at the state computed there (`layerAt`); its passage keeps its ease and its direction, its whole
// turns re-read from the travel left. Down to one step (or none), the layer simply takes that state: it no longer
// evolves on those frames.
import { MAX_TURNS } from '../schema/motion.js';
import type { DrawDocument, Layer, MotionKey } from '../types.js';
import { layerAt } from './motion.js';
import { poseOf, posed } from './pose.js';
import { frameIndex } from './timeline.js';

const mod = (x: number) => ((x % 360) + 360) % 360;

/** A passage's rotation from angle `a` to `b` (design.md § 5.1: never a shortest path). */
const travel = (a: number, b: number, k: Pick<MotionKey, 'spin' | 'turns'>) =>
  k.spin === 'cw' ? mod(b - a) + 360 * k.turns : -(mod(a - b) + 360 * k.turns);

/** Each frame's start (ms). */
function startsOf(view: DrawDocument): number[] {
  const s = [0];
  for (const f of view.timeline?.frames ?? []) s.push(s[s.length - 1] + f.ms);
  return s;
}

/** The whole turns of the part of the passage `from` → `to` (original steps) that goes from `p` to `q`: the travel
 *  that part had by the time (its share of the passage's length), rounded to the turns that land on `q`'s angle in
 *  the passage's direction. */
function partTurns(view: DrawDocument, from: MotionKey, to: MotionKey, p: MotionKey, q: MotionKey): number {
  const s = startsOf(view);
  const t = (k: MotionKey) => s[frameIndex(view, k.frame)];
  const share = (t(q) - t(p)) / Math.max(1, t(to) - t(from));
  const expected = Math.abs(travel(from.pose.t.rotation, to.pose.t.rotation, from)) * share;
  const a = p.pose.t.rotation;
  const b = q.pose.t.rotation;
  const base = from.spin === 'cw' ? mod(b - a) : mod(a - b);
  return Math.max(0, Math.min(MAX_TURNS, Math.round((expected - base) / 360)));
}

/** The layer's evolution on the frames `from` to `to` (indices of its level) only (see the head comment). The same
 *  layer when every step is inside. */
export function clipMotion(view: DrawDocument, l: Layer, from: number, to: number): Layer {
  const keys = l.motion?.keys;
  if (!keys) return l;
  const at = (k: MotionKey) => frameIndex(view, k.frame);
  const inside = (k: MotionKey) => from <= at(k) && at(k) <= to;
  if (keys.every(inside)) return l;
  const frames = view.timeline!.frames;
  /** A new step at `index`, on the passage that starts at `opts` (its options). */
  const stepAt = (index: number, opts: MotionKey): MotionKey => {
    const mode = opts.pose.kind === 'text' ? opts.pose.mode : 'auto';
    return { ...opts, frame: frames[index].id, pose: poseOf(layerAt(view, l, index), mode) };
  };
  const out: MotionKey[] = [];
  /** Each new step and the original passage it was cut from. */
  const cut = new Map<MotionKey, [MotionKey, MotionKey]>();
  const first = keys.findIndex(k => at(k) >= from);
  if (first !== 0 && (first < 0 || at(keys[first]) > from)) {
    const opts = keys[first < 0 ? keys.length - 1 : first - 1];
    const k = stepAt(from, opts);
    if (first > 0) cut.set(k, [opts, keys[first]]);
    out.push(k);
  }
  out.push(...keys.filter(inside));
  const after = keys.findIndex(k => at(k) > to);
  const last = out.at(-1);
  if (after > 0 && last && at(last) < to) {
    const k = stepAt(to, keys[after]);
    cut.set(k, [keys[after - 1], keys[after]]);
    out.push(k);
  }
  if (out.length < 2) return out.length ? { ...posed(l, out[0].pose), motion: null } : { ...l, motion: null };
  const steps = out.map((k, i) => {
    const q = out[i + 1];
    const passage = q && (cut.get(k) ?? cut.get(q));
    return passage ? { ...k, turns: partTurns(view, passage[0], passage[1], k, q) } : k;
  });
  return { ...posed(l, steps[0].pose), motion: { keys: steps } };
}
