// « Faire évoluer » on one or several layers (openspec add-draw-motion, design.md § 6.1, spec « Évolution : faire
// évoluer un calque »; proposal decisions 28 and 29): which layers may evolve together (each as it could alone: not
// locked, not evolving yet), where an evolution of a chosen length and rate starts — on the current frame, its delay
// suggesting the rate (a still project: the profile's initial delay) — and how many frames it may cover; then the
// evolution itself: the frames after the « Début » reused with their delays, the missing ones added at the end of the
// timeline at the rate chosen (as « Enchaîner » adds them; a still project becomes animated with them, without an
// animated layer), every layer given the same « Début » and « Fin ».
import { makeAnimated } from '../anim/still.js';
import { reshape } from '../anim/reshape.js';
import { frameIndex, framesOf, timelineRefusal } from '../anim/timeline.js';
import { newId } from '../ids.js';
import { layerById } from '../layer-update.js';
import { NO_ANIMATION, type OpResult } from '../op-result.js';
import type { EditorProfile } from '../profile.js';
import type { DrawDocument, Ease, Id } from '../types.js';
import { framesThatFit, startMotion } from './motion.js';

/** The first layer that keeps the others from evolving together: locked, or evolving already (null: none). */
export function evolveBlock(
  view: DrawDocument,
  ids: readonly Id[],
): { id: Id; name: string; why: 'locked' | 'evolving' } | null {
  for (const id of ids) {
    const l = layerById(view, id);
    if (l?.locked) return { id, name: l.name, why: 'locked' };
    if (l?.motion) return { id, name: l.name, why: 'evolving' };
  }
  return null;
}

/** Where an evolution of a chosen length starts: the « Début »'s frame index (0 in a still project), the frames
 *  after it, its frame's delay (the profile's initial one in a still project: what the rate starts from). */
export interface EvolveStart {
  from: number;
  after: number;
  ms: number;
  still: boolean;
}

/** null: `current` is not a frame of the level, or no animation in the profile. */
export function evolveStart(view: DrawDocument, current: Id | null, profile: EditorProfile): EvolveStart | null {
  const anim = profile.animation;
  if (!anim) return null;
  if (!view.timeline) return { from: 0, after: 0, ms: anim.delay.initial, still: true };
  const frames = framesOf(view);
  const from = current === null ? -1 : frameIndex(view, current);
  if (from < 0) return null;
  return { from, after: frames.length - 1 - from, ms: frames[from].ms, still: false };
}

/** The most frames an evolution from `start` may cover, the « Début » counted, those it adds being of `ms`: the
 *  frames after it and as many as the timeline still takes (a still project: as many as an animation holds). */
export function evolveRoom(view: DrawDocument, start: EvolveStart, ms: number, profile: EditorProfile): number {
  const anim = profile.animation;
  if (!anim || !(ms > 0)) return 0;
  if (start.still) return Math.min(anim.frames, Math.floor(anim.ms / ms));
  return 1 + start.after + framesThatFit(view, ms, profile);
}

/** Every frame of the timeline of `ms` (a still project just animated, at the rate chosen). */
function withDelays(doc: DrawDocument, ms: number): DrawDocument {
  const frames = framesOf(doc);
  return doc.timeline ? { ...doc, timeline: { ...doc.timeline, frames: frames.map(f => ({ ...f, ms })) } } : doc;
}

/** `count` frames of `ms` added at the end of the timeline, the animated layers' cells holding their last one;
 *  refused beyond the timeline's limits. */
export function appendFrames(view: DrawDocument, count: number, ms: number, profile: EditorProfile): OpResult {
  const anim = profile.animation;
  if (!anim) return { ok: false, refusal: NO_ANIMATION };
  const frames = framesOf(view);
  const last = frames[frames.length - 1]?.id;
  const n = Math.floor(count);
  if (!last || !(n > 0)) return { ok: true, doc: view };
  const added = Array.from({ length: n }, () => ({ id: newId(), ms }));
  const all = [...frames, ...added];
  const over = timelineRefusal(all, anim);
  if (over) return { ok: false, refusal: over };
  const fresh = new Set(added.map(f => f.id));
  return { ok: true, doc: reshape(view, all, (l, f) => (fresh.has(f) ? l.cells[last] : undefined)) };
}

/** Every layer of `ids` made to evolve from `from` to `to` (startMotion), one result; nothing when one of them
 *  can't. */
export function startMotions(
  view: DrawDocument,
  ids: readonly Id[],
  from: Id,
  to: Id,
  ease: Ease,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  if (!profile.animation?.evolution) return { ok: false, refusal: NO_ANIMATION };
  if (!ids.length || evolveBlock(view, ids) || ids.some(id => !layerById(view, id)))
    return { ok: true, doc: view, end: null };
  let doc = view;
  for (const id of ids) {
    const r = startMotion(doc, id, from, to, ease, profile);
    if (!r.ok) return r;
    if (!r.end) return { ok: true, doc: view, end: null };
    doc = r.doc;
  }
  return { ok: true, doc, end: to };
}

/** « Faire évoluer » for a length: the layers of `ids` evolve over `count` frames from the current one, the frames it
 *  adds (all of them in a still project) of `ms`, the frames it reuses keeping theirs (see the head comment); refused beyond the timeline's limits, as `makeAnimated` refuses, and without evolutions in the profile;
 *  fewer than 2 frames, or a layer that can't evolve: nothing changes. `end`: the « Fin »'s frame. */
export function evolveFor(
  view: DrawDocument,
  ids: readonly Id[],
  current: Id | null,
  count: number,
  ms: number,
  ease: Ease,
  profile: EditorProfile,
): OpResult<{ end: Id | null }> {
  const anim = profile.animation;
  if (!anim?.evolution) return { ok: false, refusal: NO_ANIMATION };
  const start = evolveStart(view, current, profile);
  const n = Math.floor(count);
  const none = { ok: true, doc: view, end: null } as const;
  if (!start || !(n >= 2) || !(ms > 0) || !ids.length || evolveBlock(view, ids) || ids.some(id => !layerById(view, id)))
    return none;
  const r = start.still
    ? makeAnimated(view, profile, { frames: n, layer: false })
    : appendFrames(view, n - 1 - start.after, Math.round(ms), profile);
  if (!r.ok) return r;
  const doc = start.still ? withDelays(r.doc, Math.round(ms)) : r.doc;
  const over = start.still && timelineRefusal(framesOf(doc), anim);
  if (over) return { ok: false, refusal: over };
  const frames = framesOf(doc);
  return startMotions(doc, ids, frames[start.from].id, frames[start.from + n - 1].id, ease, profile);
}
