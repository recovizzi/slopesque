// The strip's selection and its current frame, pure (spec draw-app « Animation : la frise »; animation.md § 2.2): the
// selection is a span from key `a` to key `b` (one frame: a = b), its frames taken in the timeline's order (the
// model's `frameRange`). A click chooses a frame (the current one and the selection); Maj + click spans from the
// current frame to it; « Tout » chooses every frame; while the animation plays, a click moves the playhead only (one
// plays, one does not select). After any change of the document (an action, an undo), the frame and the keys are kept
// valid: a frame that went is replaced by the one now at its place, keys that went by what is left of their span.
import { frameIndex, frameRange, framesOf, orderedFrames, type DrawDocument, type Id } from '@slopesque/draw';
import type { FrameKeys } from '../store/store';

/** The strip's state the selection rules read and change. */
export interface StripState {
  frame: Id | null;
  frameKeys: FrameKeys | null;
  playing: boolean;
}

/** The selected frames, in the timeline's order (none: a still document). */
export function selectedFrames(doc: DrawDocument, s: Pick<StripState, 'frame' | 'frameKeys'>): Id[] {
  if (s.frameKeys) {
    const ids = frameRange(doc, s.frameKeys.a, s.frameKeys.b);
    if (ids.length) return ids;
  }
  return s.frame && frameIndex(doc, s.frame) >= 0 ? [s.frame] : [];
}

/** The selection's numbers, 1-based (« 8 → 20 »), from the first to the last; null: none. */
export function selectionBounds(doc: DrawDocument, ids: readonly Id[]): { from: number; to: number } | null {
  if (!ids.length) return null;
  return { from: frameIndex(doc, ids[0]) + 1, to: frameIndex(doc, ids[ids.length - 1]) + 1 };
}

/** « 8 → 20 », or « 12 » for one frame. */
export function rangeText(doc: DrawDocument, ids: readonly Id[]): string {
  const b = selectionBounds(doc, ids);
  if (!b) return '';
  return b.from === b.to ? `${b.from}` : `${b.from} → ${b.to}`;
}

/** « les images 8 → 20 » or « l’image 12 »: what an action of the selection acts on, in its label. */
export function framesWords(doc: DrawDocument, ids: readonly Id[]): string {
  const b = selectionBounds(doc, ids);
  if (!b) return '';
  return b.from === b.to ? `l’image ${b.from}` : `les images ${b.from} → ${b.to}`;
}

/** A click on a frame (Maj: a span from the current frame to it). While playing: the playhead only. */
export function clickFrame(s: StripState, id: Id, shift: boolean): Partial<StripState> {
  if (s.playing) return { frame: id };
  if (shift && s.frame) return { frameKeys: { a: s.frame, b: id } };
  return { frame: id, frameKeys: { a: id, b: id } };
}

/** « Tout »: every frame (the current one stays). */
export function chooseAll(doc: DrawDocument): Pick<StripState, 'frameKeys'> | null {
  const frames = framesOf(doc);
  return frames.length ? { frameKeys: { a: frames[0].id, b: frames[frames.length - 1].id } } : null;
}

/** A key of the bracket dragged to frame `to`: the other key stays (they may cross). */
export const moveKey = (keys: FrameKeys, which: 'a' | 'b', to: Id): FrameKeys =>
  keys[which] === to ? keys : { ...keys, [which]: to };

/** The frame and the keys kept valid after the document went from `prev` to `doc` (null: nothing to change). */
export function followFrames(prev: DrawDocument, doc: DrawDocument, s: StripState): Partial<StripState> | null {
  const frames = framesOf(doc);
  if (!frames.length)
    return s.frame || s.frameKeys || s.playing ? { frame: null, frameKeys: null, playing: false } : null;
  const has = (id: Id | null | undefined): id is Id => !!id && frameIndex(doc, id) >= 0;
  let frame = s.frame;
  if (!has(frame)) {
    const was = frame ? frameIndex(prev, frame) : 0;
    frame = frames[Math.min(Math.max(was, 0), frames.length - 1)].id;
  }
  let keys = s.frameKeys;
  if (!keys || !has(keys.a) || !has(keys.b)) {
    const kept = keys ? orderedFrames(doc, frameRange(prev, keys.a, keys.b)) : [];
    keys = kept.length ? { a: kept[0], b: kept[kept.length - 1] } : { a: frame, b: frame };
  }
  const playing = s.playing && frames.length > 1;
  if (frame === s.frame && keys === s.frameKeys && playing === s.playing) return null;
  return { frame, frameKeys: keys, playing };
}
