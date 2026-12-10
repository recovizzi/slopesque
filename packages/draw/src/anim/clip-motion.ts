// An evolution clipped to a range of its level's frames (add-draw-motion design.md § 7, « Animer ce calque »): the
// composition's timeline is a copy of its span's frames only, so a step outside it is replaced by a step at the
// range's bound, holding what that frame shows (`poseAt`: a « Machine à écrire » text its typed graphemes, a shape
// between two sorts the nearer step's sort); its passage keeps its direction, its whole turns re-read from the travel
// left; the evolution keeps its one ease (decision 37), over the range's part. Down to one step (or none), the layer
// simply takes that state: it no longer evolves on those frames. The layer reflects its new « Début » (`withMotion`).
import { MAX_TURNS } from '../schema/motion.js';
import type { DrawDocument, Layer, MotionKey } from '../types.js';
import { withEase } from './ease.js';
import { poseAt } from './motion.js';
import { withMotion } from './pose.js';
import { mod360, travel } from './rotation.js';
import { frameIndex, framesOf, frameStarts } from './timeline.js';

/** The whole turns of the part of the passage `from` → `to` (original steps) that goes from `p` to `q`: the travel
 *  that part had by the time (its share of the passage's length), rounded to the turns that land on `q`'s angle in
 *  the passage's direction. */
function partTurns(view: DrawDocument, from: MotionKey, to: MotionKey, p: MotionKey, q: MotionKey): number {
  const s = view.timeline ? frameStarts(view.timeline) : [0];
  const t = (k: MotionKey) => s[frameIndex(view, k.frame)];
  const share = (t(q) - t(p)) / Math.max(1, t(to) - t(from));
  const expected = Math.abs(travel(from.pose.t.rotation, to.pose.t.rotation, from.spin, from.turns)) * share;
  const a = p.pose.t.rotation;
  const b = q.pose.t.rotation;
  const base = from.spin === 'cw' ? mod360(b - a) : mod360(a - b);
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
  const frames = framesOf(view);
  /** A new step at `index`, on the passage that starts at `opts` (its options). */
  const stepAt = (index: number, opts: MotionKey): MotionKey => {
    const mode = opts.pose.kind === 'text' ? opts.pose.mode : 'auto';
    return { ...opts, frame: frames[index].id, pose: poseAt(view, l, index, mode) };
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
  if (out.length < 2) return withMotion(out.length ? withMotion(l, { keys: out }) : l, null);
  const steps = out.map((k, i) => {
    const q = out[i + 1];
    const passage = q && (cut.get(k) ?? cut.get(q));
    return passage ? { ...k, turns: partTurns(view, passage[0], passage[1], k, q) } : k;
  });
  return withMotion(l, { keys: withEase(steps, keys[0].ease) });
}
