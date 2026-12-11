// The operations of an evolution (openspec add-draw-motion, design.md § 6.1, spec « Évolution »), on a level seen as a
// document (levels/lens.ts): « Faire évoluer » (two steps, the « Début » and the « Fin », at the layer's state; a length
// from the current frame, several layers, a still project: ops/evolve.ts), « Ajouter des images » (frames inserted
// after the « Début » when the strip's selection covers fewer than 3), a passage's options (direction, turns, a
// text's mode; the ease, the whole evolution's), a step dragged along the strip (its state with it, strictly between its neighbours; the span over the steps),
// « Supprimer l'étape », and « Retirer l'évolution » (the layer keeps the state of a frame). A step's own edits go
// through the frame view (anim/frame-edit.ts). A locked layer does not change.
import { MAX_TURNS } from '../schema/motion.js';
import { evolutionEase, withEase } from '../anim/ease.js';
import { spanOverSteps } from '../anim/frame-step.js';
import { reshape } from '../anim/reshape.js';
import { stillAt, stepIndices, type MotionOptions } from '../anim/motion.js';
import { poseOf, withMotion } from '../anim/pose.js';
import { coverSpan, frameIndex, framesOf, timelineRefusal, totalOf } from '../anim/timeline.js';
import { newId } from '../ids.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Ease, Id, Layer, Motion, MotionKey, Spin, TextMode } from '../types.js';
import { layerById, updateLayer } from '../layer-update.js';
import { NO_ANIMATION, type OpResult } from '../op-result.js';

/** An evolution on the strip's selection covering fewer frames than this offers « Ajouter des images ». */
export const MOTION_MIN_FRAMES = 3;
/** « Ajouter des images »: 1 s, at 10 (the default), 15 or 25 frames per second: frames of 100, 70 or 40 ms. */
export const MOTION_FPS = [
  { fps: 10, ms: 100 },
  { fps: 15, ms: 70 },
  { fps: 25, ms: 40 },
] as const;

/** How many frames the evolution from `from` to `to` covers (both included; 0: unknown frames). */
export function motionCoverage(view: DrawDocument, from: Id, to: Id): number {
  const a = frameIndex(view, from);
  const b = frameIndex(view, to);
  return a < 0 || b < a ? 0 : b - a + 1;
}

/** « Faire évoluer »: the layer gets two steps at its current state — the « Début » on `from`, the « Fin » (a copy) on
 *  `to` —, the passage eased by `ease` (the last one chosen; Douce otherwise), clockwise, no turn, a text in
 *  « Automatique »; the layer's span covers Début → Fin (visible all its evolution). Refused without evolutions in the
 *  profile; a locked or already evolving layer, or `from` not before `to`: nothing changes. `end`: the « Fin »'s frame,
 *  where the editor goes (null: nothing done). Several layers, a length, a still project: ops/evolve.ts. */
export function startMotion(
  view: DrawDocument,
  id: Id,
  from: Id,
  to: Id,
  ease: Ease,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  if (!profile.animation?.evolution) return { ok: false, refusal: NO_ANIMATION };
  const l = layerById(view, id);
  const none = { ok: true, doc: view, end: null } as const;
  const [i, j] = [frameIndex(view, from), frameIndex(view, to)];
  if (!l || l.locked || l.motion || !(i >= 0 && i < j)) return none;
  const pose = poseOf(l);
  const key = (frame: Id): MotionKey => ({ frame, pose, ease, spin: 'cw', turns: 0 });
  const next = updateLayer(view, id, x => coverSpan(view, withMotion(x, { keys: [key(from), key(to)] }), i, j));
  return { ok: true, doc: next, end: to };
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

/** The options of passage k (from step k to step k + 1): its direction, its whole turns (0 to 20), a text's mode;
 *  and the ease, of the whole evolution (decision 37: written on every step). */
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

/** A passage's options (the banner's « ▾ », a ◆'s menu); an ease goes to every step: the whole evolution's. */
export function setPassage(view: DrawDocument, id: Id, k: number, patch: PassagePatch): DrawDocument {
  return editMotion(view, id, m => {
    const key = m.keys[k];
    if (!key) return m;
    const turns =
      patch.turns === undefined || !Number.isFinite(patch.turns)
        ? key.turns
        : Math.max(0, Math.min(MAX_TURNS, Math.round(patch.turns)));
    const spin = patch.spin ?? key.spin;
    const p = key.pose;
    const pose = p.kind === 'text' && patch.mode && patch.mode !== p.mode ? { ...p, mode: patch.mode } : p;
    const keys = patch.ease ? withEase(m.keys, patch.ease) : m.keys.slice();
    if (spin !== key.spin || turns !== key.turns || pose !== p) keys[k] = { ...keys[k], spin, turns, pose };
    return keys.every((x, i) => x === m.keys[i]) ? m : { keys };
  });
}

/** A step dragged to `frame` (a ◆ on the span bar), its state with it, kept strictly between its neighbours; the
 *  layer's span stretched over the steps (an end dragged outward lengthens the evolution, as every other way does). */
export function moveStep(view: DrawDocument, id: Id, k: number, frame: Id): DrawDocument {
  const frames = framesOf(view);
  const moved = editMotion(view, id, (m, l) => {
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
  return moved === view ? view : updateLayer(moved, id, l => spanOverSteps(moved, l));
}

/** « Retirer l'évolution (garder l'état de cette image) »: the layer takes its state on frame `index`, without an
 *  evolution. */
export function stopMotion(view: DrawDocument, id: Id, index: number, o: MotionOptions = {}): DrawDocument {
  return updateLayer(view, id, l => (!l.motion || l.locked ? l : { ...stillAt(view, l, index, o), motion: null }));
}

/** « Supprimer l'étape »: step `k` removed, the passage before it reaching the next step with its own direction and
 *  turns; removing the « Début » or the « Fin » makes the neighbour the new one; the evolution keeps its ease. An
 *  evolution keeps 2 steps at least, and the layer's span stays: it is as visible as before. Locked, out of range or
 *  at 2 steps: nothing changes. */
export function removeStep(view: DrawDocument, id: Id, k: number): DrawDocument {
  return editMotion(view, id, m =>
    m.keys.length <= 2 || !m.keys[k]
      ? m
      : {
          keys: withEase(
            m.keys.filter((_, i) => i !== k),
            evolutionEase(m),
          ),
        },
  );
}
