// The operations of an evolution (openspec add-draw-motion, design.md § 6.1, spec « Évolution »), on a level seen as a
// document (levels/lens.ts): « Faire évoluer » (two steps, the « Début » and the « Fin », at the layer's state; a still
// project becomes animated first, 1 s of 10 frames, without an animated layer), « Ajouter des images » (frames
// inserted after the « Début » when the evolution would cover fewer than 3), a passage's options (ease, direction,
// turns, a text's mode), a step dragged along the strip (its state with it, strictly between its neighbours), and
// « Supprimer l'évolution » (the layer keeps the state of a frame). A step's own edits go through the frame view
// (anim/frame-edit.ts). A locked layer does not change.
import { MAX_TURNS } from '../schema/motion.js';
import { makeAnimated } from '../anim/still.js';
import { reshape } from '../anim/reshape.js';
import { stillAt, stepIndices, type MotionOptions } from '../anim/motion.js';
import { poseOf, withMotion } from '../anim/pose.js';
import { coverSpan, frameIndex, framesOf, spanIndices, timelineRefusal, totalOf } from '../anim/timeline.js';
import { newId } from '../ids.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Ease, Id, Layer, Motion, MotionKey, Spin, TextMode } from '../types.js';
import { layerById, updateLayer } from '../layer-update.js';
import { NO_ANIMATION, type OpResult } from '../op-result.js';

/** The frames a still project gets for an evolution: 1 s of 10 frames (of the profile's initial delay). */
const MOTION_FRAMES = 10;
/** An evolution covering fewer frames than this offers « Ajouter des images ». */
export const MOTION_MIN_FRAMES = 3;
/** « Ajouter des images »: 1 s, at 10 (the default), 15 or 25 frames per second: frames of 100, 70 or 40 ms. */
export const MOTION_FPS = [
  { fps: 10, ms: 100 },
  { fps: 15, ms: 70 },
  { fps: 25, ms: 40 },
] as const;

/** Where « Faire évoluer » puts the steps (design.md § 6.1): the « Début » on the current frame, or the first of the
 *  strip's selection (of more than one frame); the « Fin » on the selection's last, else the last of the layer's span
 *  (the whole timeline without one). Without a selection, when the current frame leaves fewer than 3 frames up to the
 *  « Fin » (at the end of the timeline, where the editor stands after another evolution), the evolution reuses the
 *  existing frames: the layer's whole span when it has 3 frames or more, else the whole timeline. null: still, or no
 *  frame after the « Début » and too few frames to reuse (the editor offers more frames). */
export function motionBounds(
  view: DrawDocument,
  id: Id,
  current: Id,
  selection: readonly Id[],
): { from: Id; to: Id } | null {
  const frames = framesOf(view);
  const l = layerById(view, id);
  if (!frames.length || !l) return null;
  const sel = frames.filter(f => selection.includes(f.id));
  if (sel.length > 1) return { from: sel[0].id, to: sel[sel.length - 1].id };
  const span = spanIndices(view, l);
  const whole = { from: 0, to: frames.length - 1 };
  const own = span === 'all' || span === 'none' ? whole : span;
  const covers = (r: { from: number; to: number }) => r.from >= 0 && r.to - r.from + 1 >= MOTION_MIN_FRAMES;
  const here = { from: frameIndex(view, current), to: own.to };
  const r = [here, own, whole].find(covers) ?? here;
  return r.from >= 0 && r.to > r.from ? { from: frames[r.from].id, to: frames[r.to].id } : null;
}

/** How many frames the evolution from `from` to `to` covers (both included; 0: unknown frames). */
export function motionCoverage(view: DrawDocument, from: Id, to: Id): number {
  const a = frameIndex(view, from);
  const b = frameIndex(view, to);
  return a < 0 || b < a ? 0 : b - a + 1;
}

/** « Faire évoluer »: the layer gets two steps at its current state — the « Début » on `from`, the « Fin » (a copy) on
 *  `to` —, the passage eased by `ease` (the last one chosen; Douce otherwise), clockwise, no turn, a text in
 *  « Automatique »; the layer's span covers Début → Fin (visible all its evolution). A still project becomes animated first (1 s of 10 frames, no animated layer: the « Début » on the
 *  first, the « Fin » on the last; `from` and `to` are not read). Refused without evolutions in the profile, and as
 *  `makeAnimated` refuses; a locked or already evolving layer, or `from` not before `to`: nothing changes. `end`: the
 *  « Fin »'s frame, where the editor goes (null: nothing done). */
export function startMotion(
  view: DrawDocument,
  id: Id,
  from: Id | null,
  to: Id | null,
  ease: Ease,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  if (!profile.animation?.evolution) return { ok: false, refusal: NO_ANIMATION };
  const l = layerById(view, id);
  const none = { ok: true, doc: view, end: null } as const;
  if (!l || l.locked || l.motion) return none;
  let doc = view;
  let [a, b] = [from, to];
  if (!doc.timeline) {
    const r = makeAnimated(doc, profile, { frames: MOTION_FRAMES, layer: false });
    if (!r.ok) return r;
    doc = r.doc;
    const frames = framesOf(doc);
    [a, b] = [frames[0].id, frames[frames.length - 1].id];
  }
  if (a === null || b === null || !(frameIndex(doc, a) >= 0 && frameIndex(doc, a) < frameIndex(doc, b))) return none;
  const pose = poseOf(l);
  const key = (frame: Id): MotionKey => ({ frame, pose, ease, spin: 'cw', turns: 0 });
  const [i, j] = [frameIndex(doc, a), frameIndex(doc, b)];
  const next = updateLayer(doc, id, x => coverSpan(doc, withMotion(x, { keys: [key(a), key(b)] }), i, j));
  return { ok: true, doc: next, end: b };
}

/** How many frames of `ms` the level's timeline can still take (« la fenêtre dit combien tiennent »). */
export function framesThatFit(view: DrawDocument, ms: number, profile: EditorProfile): number {
  const anim = profile.animation;
  if (!anim || !(ms > 0)) return 0;
  const frames = framesOf(view);
  const total = totalOf(frames);
  return Math.max(0, Math.min(anim.frames - frames.length, Math.floor((anim.ms - total) / ms)));
}

/** « Ajouter des images »: `count` frames of `ms` inserted after `after` (an evolution's « Début »; the animated
 *  layers' cells linked to its cell), refused beyond the timeline's limits; then « Faire évoluer » from `after` to
 *  the last of `ids`. Frames inserted inside an existing evolution are interpolated by themselves. */
export function addMotionFrames(
  view: DrawDocument,
  after: Id,
  count: number,
  ms: number,
  profile: EditorProfile,
): OpResult<{ ids: Id[] }> {
  const anim = profile.animation;
  const i = frameIndex(view, after);
  if (!anim) return { ok: false, refusal: NO_ANIMATION };
  const n = Math.max(0, Math.floor(count));
  if (i < 0 || !n || !(ms > 0)) return { ok: true, doc: view, ids: [] };
  const added = Array.from({ length: n }, () => ({ id: newId(), ms: Math.round(ms) }));
  const frames = framesOf(view).slice();
  frames.splice(i + 1, 0, ...added);
  const refusal = timelineRefusal(frames, anim);
  if (refusal) return { ok: false, refusal };
  const fresh = new Set(added.map(f => f.id));
  const doc = reshape(view, frames, (l, f) => (fresh.has(f) ? l.cells[after] : undefined));
  return { ok: true, doc, ids: added.map(f => f.id) };
}

/** The options of passage k (from step k to step k + 1): its ease, its direction, its whole turns (0 to 20), a text's
 *  mode. */
export interface PassagePatch {
  ease?: Ease;
  spin?: Spin;
  turns?: number;
  mode?: TextMode;
}

/** The layer's evolution through `f` (a locked layer, or none: nothing changes). */
function editMotion(view: DrawDocument, id: Id, f: (m: Motion, l: Layer) => Motion): DrawDocument {
  return updateLayer(view, id, l => {
    if (!l.motion || l.locked) return l;
    const m = f(l.motion, l);
    return m === l.motion ? l : withMotion(l, m);
  });
}

/** A passage's options (the banner's « ▾ », a ◆'s menu). */
export function setPassage(view: DrawDocument, id: Id, k: number, patch: PassagePatch): DrawDocument {
  return editMotion(view, id, m => {
    const key = m.keys[k];
    if (!key) return m;
    const turns =
      patch.turns === undefined || !Number.isFinite(patch.turns)
        ? key.turns
        : Math.max(0, Math.min(MAX_TURNS, Math.round(patch.turns)));
    const ease = patch.ease ?? key.ease;
    const spin = patch.spin ?? key.spin;
    const p = key.pose;
    const pose = p.kind === 'text' && patch.mode && patch.mode !== p.mode ? { ...p, mode: patch.mode } : p;
    if (ease === key.ease && spin === key.spin && turns === key.turns && pose === p) return m;
    const next = { ...key, ease, spin, turns, pose };
    const keys = m.keys.slice();
    keys[k] = next;
    return { keys };
  });
}

/** A step dragged to `frame` (a ◆ on the span bar), its state with it, kept strictly between its neighbours. */
export function moveStep(view: DrawDocument, id: Id, k: number, frame: Id): DrawDocument {
  const frames = framesOf(view);
  return editMotion(view, id, (m, l) => {
    const at = stepIndices(view, l);
    const to = frameIndex(view, frame);
    if (!m.keys[k] || to < 0 || at.some(i => i < 0)) return m;
    const lo = k > 0 ? at[k - 1] + 1 : 0;
    const hi = k < at.length - 1 ? at[k + 1] - 1 : frames.length - 1;
    const i = Math.max(lo, Math.min(hi, to));
    if (i === at[k]) return m;
    const keys = m.keys.slice();
    keys[k] = { ...m.keys[k], frame: frames[i].id };
    return { keys };
  });
}

/** « Supprimer l'évolution (garder l'état de cette image) »: the layer takes its state on frame `index`, without an
 *  evolution. */
export function stopMotion(view: DrawDocument, id: Id, index: number, o: MotionOptions = {}): DrawDocument {
  return updateLayer(view, id, l => (!l.motion || l.locked ? l : { ...stillAt(view, l, index, o), motion: null }));
}
