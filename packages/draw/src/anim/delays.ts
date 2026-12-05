// The frames' delays (« Durée… », vitesse ×0,5 / ×2), on the strip's selection: from 20 ms to 10 s by 10 ms (the
// profile's `AnimLimits.delay`), refused when the timeline would last longer than the profile allows. Changing the
// speed changes the delays, never the frames (animation.md § 1.4).
import type { OpResult } from '../ops/common.js';
import { clampDelay, type EditorProfile } from '../profile.js';
import type { DrawDocument, Frame, Id } from '../types.js';
import { orderedFrames, timelineRefusal } from './timeline.js';

/** The selected frames' delays through `f` (brought into the limits), refused beyond the profile's length. */
function retime(doc: DrawDocument, ids: readonly Id[], profile: EditorProfile, f: (ms: number) => number): OpResult {
  const anim = profile.animation;
  if (!anim) return { ok: false, refusal: { kind: 'animation' } };
  const sel = new Set(orderedFrames(doc, ids));
  if (!sel.size) return { ok: true, doc };
  let changed = false;
  const frames = doc.timeline!.frames.map((fr): Frame => {
    if (!sel.has(fr.id)) return fr;
    const ms = clampDelay(f(fr.ms), anim);
    if (ms === fr.ms) return fr;
    changed = true;
    return { ...fr, ms };
  });
  if (!changed) return { ok: true, doc };
  const refusal = timelineRefusal(
    frames.length,
    frames.reduce((t, fr) => t + fr.ms, 0),
    anim,
  );
  return refusal ? { ok: false, refusal } : { ok: true, doc: { ...doc, timeline: { frames } } };
}

/** « Durée… »: one delay for every selected frame (rounded to the step, between the bounds). */
export const setDelays = (doc: DrawDocument, ids: readonly Id[], ms: number, profile: EditorProfile) =>
  retime(doc, ids, profile, () => ms);

/** Vitesse: `speed` 2 plays the selection twice as fast (its delays halved), 0.5 twice as slow; a speed that is not a
 *  positive number changes nothing. */
export function changeSpeed(doc: DrawDocument, ids: readonly Id[], speed: number, profile: EditorProfile): OpResult {
  if (!(Number.isFinite(speed) && speed > 0)) return { ok: true, doc };
  return retime(doc, ids, profile, ms => ms / speed);
}
