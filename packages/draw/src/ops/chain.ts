// « Enchaîner » (openspec add-draw-motion, spec draw-app « Évolution : enchaîner »; proposal choice 29): a new
// passage after an evolution's « Fin », on a level seen as a document. It covers `count` frames after the « Fin »:
// those that follow it first, then the missing ones added at the end of the timeline (of the « Fin » frame's delay;
// the animated layers' cells holding their last one), within the timeline's limits. A new step, a copy of the « Fin »,
// goes on the last of them — the old « Fin » becomes a step in the middle, nothing jumps —; the new passage goes
// clockwise, no turn, and the evolution's ease (decision 37) now runs to the new « Fin »; the layer's span covers the
// new passage. Refused at 8 steps; a locked layer, or one without an evolution, does not change.
import { MAX_KEYS } from '../schema/motion.js';
import { stepIndices } from '../anim/motion.js';
import { withMotion } from '../anim/pose.js';
import { coverSpan, framesOf } from '../anim/timeline.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Id } from '../types.js';
import { layerById, updateLayer } from '../layer-update.js';
import { NO_ANIMATION, type OpResult, type Refusal } from '../op-result.js';
import { appendFrames } from './evolve.js';
import { framesThatFit } from './motion.js';

/** What « Enchaîner » on the layer would start from: its « Fin »'s frame index, the frames after it, the delay of
 *  the frames it adds, and the length it proposes (the passage before's, in frames); null: no evolution there. */
export interface ChainStart {
  end: number;
  after: number;
  ms: number;
  proposed: number;
}

export function chainStart(view: DrawDocument, id: Id): ChainStart | null {
  const l = layerById(view, id);
  const frames = framesOf(view);
  if (!l?.motion || !frames.length) return null;
  const at = stepIndices(view, l);
  const end = at[at.length - 1];
  if (end === undefined || end < 0) return null;
  const before = at[at.length - 2] ?? end - 1;
  return { end, after: frames.length - 1 - end, ms: frames[end].ms, proposed: Math.max(1, end - before) };
}

/** Why « Enchaîner » can't be done on the layer: 8 steps already, or locked (null: it can). */
export function chainRefusal(view: DrawDocument, id: Id): Refusal | null {
  const l = layerById(view, id);
  if (!l?.motion) return null;
  if (l.locked) return { kind: 'locked' };
  return l.motion.keys.length >= MAX_KEYS ? { kind: 'steps', limit: MAX_KEYS } : null;
}

/** How many frames a chained passage may cover: those after the « Fin », and as many as the timeline still takes. */
export function chainRoom(view: DrawDocument, start: ChainStart, profile: EditorProfile): number {
  return start.after + framesThatFit(view, start.ms, profile);
}

/** « Enchaîner » `count` frames after the layer's « Fin » (see the head comment); `end`: the new « Fin »'s frame,
 *  where the editor goes (null: nothing done). */
export function chainMotion(
  view: DrawDocument,
  id: Id,
  count: number,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  const none = { ok: true, doc: view, end: null } as const;
  const start = chainStart(view, id);
  const n = Math.floor(count);
  if (!profile.animation?.evolution) return { ok: false, refusal: NO_ANIMATION };
  if (!start || !(n > 0) || layerById(view, id)?.locked) return none;
  const refusal = chainRefusal(view, id);
  if (refusal) return { ok: false, refusal };
  const added = appendFrames(view, n - start.after, start.ms, profile);
  if (!added.ok) return added;
  const doc = added.doc;
  const target = framesOf(doc)[start.end + n].id;
  const next = updateLayer(doc, id, l => {
    const keys = l.motion!.keys;
    const fin = { ...keys[keys.length - 1], ease: keys[0].ease };
    const chained = [...keys.slice(0, -1), { ...fin, spin: 'cw' as const, turns: 0 }, { ...fin, frame: target }];
    return coverSpan(doc, withMotion(l, { keys: chained }), start.end, start.end + n);
  });
  return { ok: true, doc: next, end: target };
}
