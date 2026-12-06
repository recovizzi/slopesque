// « Enchaîner » (openspec add-draw-motion, spec draw-app « Évolution : enchaîner »; proposal choice 29): a new
// passage after an evolution's « Fin », on a level seen as a document. It covers `count` frames after the « Fin »:
// those that follow it first, then the missing ones added at the end of the timeline (of the « Fin » frame's delay;
// the animated layers' cells holding their last one), within the timeline's limits. A new step, a copy of the « Fin »,
// goes on the last of them — the old « Fin » becomes a step in the middle, nothing jumps —; the new passage takes the
// given ease, clockwise, no turn; a span of the layer ending before it is stretched to it. Refused at 8 steps; a
// locked layer, or one without an evolution, does not change.
import { MAX_KEYS } from '../schema/motion.js';
import { stepIndices } from '../anim/motion.js';
import { withMotion } from '../anim/pose.js';
import { reshape } from '../anim/reshape.js';
import { framesOf, spanIndices, timelineRefusal } from '../anim/timeline.js';
import { newId } from '../ids.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Ease, Id, Layer } from '../types.js';
import { layerById, updateLayer, type OpResult, type Refusal } from './common.js';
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

/** The layer with its span stretched to frame `to` (an index) when it ends before. */
function stretched(view: DrawDocument, l: Layer, to: number): Layer {
  const s = spanIndices(view, l);
  if (typeof s !== 'object' || s.to >= to || !l.span || !('from' in l.span)) return l;
  return { ...l, span: { from: l.span.from, to: framesOf(view)[to].id } };
}

/** « Enchaîner » `count` frames after the layer's « Fin » (see the head comment); `end`: the new « Fin »'s frame,
 *  where the editor goes (null: nothing done). */
export function chainMotion(
  view: DrawDocument,
  id: Id,
  count: number,
  ease: Ease,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  const none = { ok: true, doc: view, end: null } as const;
  const start = chainStart(view, id);
  const n = Math.floor(count);
  if (!profile.animation?.evolution) return { ok: false, refusal: { kind: 'animation' } };
  if (!start || !(n > 0) || layerById(view, id)?.locked) return none;
  const refusal = chainRefusal(view, id);
  if (refusal) return { ok: false, refusal };
  let doc = view;
  const missing = n - start.after;
  if (missing > 0) {
    const frames = framesOf(view);
    const last = frames[frames.length - 1].id;
    const added = Array.from({ length: missing }, () => ({ id: newId(), ms: start.ms }));
    const all = [...frames, ...added];
    const over = timelineRefusal(
      all.length,
      all.reduce((t, f) => t + f.ms, 0),
      profile.animation,
    );
    if (over) return { ok: false, refusal: over };
    const fresh = new Set(added.map(f => f.id));
    doc = reshape(view, all, (l, f) => (fresh.has(f) ? l.cells[last] : undefined));
  }
  const target = framesOf(doc)[start.end + n].id;
  const next = updateLayer(doc, id, l => {
    const keys = l.motion!.keys;
    const fin = keys[keys.length - 1];
    const chained = [...keys.slice(0, -1), { ...fin, ease, spin: 'cw' as const, turns: 0 }, { ...fin, frame: target }];
    return stretched(doc, withMotion(l, { keys: chained }), start.end + n);
  });
  return { ok: true, doc: next, end: target };
}
