// « Aller-retour » and the evolutions (openspec add-draw-motion, design.md § 6.3): when the selection holds a step,
// the copies show the states their originals had — a step on the copy of each step's frame of the selection and on
// the last copy (its computed state), the return's passages turned over —; a step is also set on the turn (the
// selection's last frame) and on the frame after the copies when they fall inside a passage. Each new passage's
// rotation travels exactly what the original frames turned between its two states (the direction and turns read from
// it). The evolution keeps its one ease (decision 37), now over its new length. Beyond 8 steps the action is refused
// (`steps`, « 8 étapes au plus »).
import type { OpResult, Refusal } from '../op-result.js';
import { MAX_KEYS } from '../schema/motion.js';
import type { DrawDocument, Id, Layer, MotionKey, Pose } from '../types.js';
import { evolutionEase, withEase } from './ease.js';
import { passageAt, poseAt, stepIndices } from './motion.js';
import { withOptions } from './motion-frames.js';
import { withMotion } from './pose.js';
import { passageOf, passageTravel } from './rotation.js';
import { framesOf } from './timeline.js';

/** A copied frame and the frame it copies. */
export interface FrameCopy {
  id: Id;
  of: Id;
}

/** A step of the result: its frame, the original frame whose state it holds, its pose; `key`: an original step. */
interface Entry {
  frame: Id;
  j: number;
  pose: Pose;
  key: MotionKey | null;
}

/** The layer's evolution after the copies (`before`: the level before; `after`: with the copies in). */
function boomerangLayer(
  before: DrawDocument,
  l: Layer,
  after: DrawDocument,
  sel: readonly Id[],
  copies: readonly FrameCopy[],
): Layer | Refusal {
  const motion = l.motion;
  const at = stepIndices(before, l);
  const ids = framesOf(before).map(f => f.id);
  const index = new Map(ids.map((id, i) => [id, i]));
  if (!motion || !copies.length || !sel.some(id => at.includes(index.get(id)!))) return l;
  const keys = motion.keys;
  const last = at.length - 1;
  const inside = (j: number) => at[0] < j && j < at[last] && !at.includes(j);
  const modeAt = (j: number) => {
    const p = keys[passageAt(before, l, j)!.k].pose;
    return p.kind === 'text' ? p.mode : 'auto';
  };
  const computed = (frame: Id, j: number): Entry => ({ frame, j, pose: poseAt(before, l, j, modeAt(j)), key: null });
  const entries: Entry[] = keys.map((key, k) => ({ frame: key.frame, j: at[k], pose: key.pose, key }));
  const turn = index.get(sel[sel.length - 1])!;
  if (inside(turn)) entries.push(computed(ids[turn], turn));
  for (const c of copies) {
    const j = index.get(c.of)!;
    const k = at.indexOf(j);
    if (k >= 0) entries.push({ frame: c.id, j, pose: keys[k].pose, key: null });
  }
  const end = copies[copies.length - 1];
  if (!entries.some(e => e.frame === end.id)) entries.push(computed(end.id, index.get(end.of)!));
  if (turn + 1 < ids.length && inside(turn + 1)) entries.push(computed(ids[turn + 1], turn + 1));
  if (entries.length > MAX_KEYS) return { kind: 'steps', limit: MAX_KEYS };
  const order = new Map(framesOf(after).map((f, i) => [f.id, i]));
  entries.sort((a, b) => order.get(a.frame)! - order.get(b.frame)!);
  // the unwrapped angle each original frame had: the passages' travels added up
  const cum = [keys[0].pose.t.rotation];
  for (let k = 0; k < last; k++) cum.push(cum[k] + passageTravel(keys, k));
  const turned = (j: number) => {
    const p = passageAt(before, l, j)!;
    return cum[p.k] + passageTravel(keys, p.k) * p.e;
  };
  const passageOfFrame = (j: number) => Math.min(Math.max(0, last - 1), passageAt(before, l, j)!.k);
  const out = entries.map((x, i): MotionKey => {
    const y = entries[i + 1];
    if (x.key && y?.key && keys.indexOf(y.key) === keys.indexOf(x.key) + 1) return x.key;
    const base: MotionKey = x.key ?? { frame: x.frame, pose: x.pose, ease: keys[0].ease, spin: 'cw', turns: 0 };
    if (!y) return x.key ?? withOptions(base, keys[passageOfFrame(x.j)], false);
    const back = y.j < x.j;
    const options = withOptions(base, keys[passageOfFrame(back ? y.j : x.j)], back);
    const T = turned(y.j) - turned(x.j);
    return { ...options, ...passageOf(T, x.pose.t.rotation, y.pose.t.rotation, options.spin) };
  });
  return withMotion(l, { keys: withEase(out, evolutionEase(motion)) });
}

const isRefusal = (x: Layer | Refusal): x is Refusal => !('id' in x);

/** The evolutions of the level after « Aller-retour » (`after`: the level with the copies inserted after the
 *  selection `sel`, the copies `copies` in their order); refused beyond 8 steps. */
export function boomerangMotion(
  before: DrawDocument,
  after: DrawDocument,
  sel: readonly Id[],
  copies: readonly FrameCopy[],
): OpResult {
  let changed = false;
  const layers: Layer[] = [];
  for (const l of after.layers) {
    const was = before.layers.find(b => b.id === l.id);
    const n = was?.motion && was.motion === l.motion ? boomerangLayer(before, was, after, sel, copies) : l;
    if (isRefusal(n)) return { ok: false, refusal: n };
    const layer = n;
    if (layer !== l && layer !== was) changed = true;
    layers.push(layer === was ? l : layer);
  }
  return { ok: true, doc: changed ? { ...after, layers } : after };
}
