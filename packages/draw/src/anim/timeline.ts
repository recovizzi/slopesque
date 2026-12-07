// The timeline read (design.md § 9, animation.md § 4): one timeline per project, its frames in playing order with
// stable ids and delays; a frame selection is a set of frame ids, always taken in the timeline's order; a layer's
// span is by frame ids (inserting or deleting frames shifts nothing). Visible on frame i:
// `!hidden && (span === null || index(from) ≤ i ≤ index(to))`; an empty span: on no frame.
import { clampDelay, type AnimLimits } from '../profile.js';
import type { Refusal } from '../op-result.js';
import type { DrawDocument, Frame, Id, Layer, Timeline } from '../types.js';

export const framesOf = (doc: DrawDocument): readonly Frame[] => doc.timeline?.frames ?? [];

/** The frame's place in the timeline (-1: none). */
export const frameIndex = (doc: DrawDocument, id: Id) => framesOf(doc).findIndex(f => f.id === id);

/** The known ids of `ids`, in the timeline's order, each once. */
export function orderedFrames(doc: DrawDocument, ids: readonly Id[]): Id[] {
  const set = new Set(ids);
  return framesOf(doc)
    .filter(f => set.has(f.id))
    .map(f => f.id);
}

/** The frames from key `a` to key `b` (Maj + clic: « 8 → 20 »), both included, in the timeline's order whichever
 *  comes first; an unknown key: none. */
export function frameRange(doc: DrawDocument, a: Id, b: Id): Id[] {
  const i = frameIndex(doc, a);
  const j = frameIndex(doc, b);
  if (i < 0 || j < 0) return [];
  return framesOf(doc)
    .slice(Math.min(i, j), Math.max(i, j) + 1)
    .map(f => f.id);
}

/** The frame `delta` places away (« , » : -1, « . » : +1), looping; null for an unknown frame. */
export function stepFrame(doc: DrawDocument, id: Id, delta: number): Id | null {
  const frames = framesOf(doc);
  const i = frameIndex(doc, id);
  if (i < 0) return null;
  const n = frames.length;
  return frames[(((i + Math.trunc(delta)) % n) + n) % n].id;
}

/** The total length of the frames (ms): all of them, or the given ones. */
export function totalMs(doc: DrawDocument, ids?: readonly Id[]): number {
  const set = ids && new Set(ids);
  return totalOf(framesOf(doc).filter(f => !set || set.has(f.id)));
}

/** The running sums of `delays` (ms): each one's start, then the total length. */
export function startsOfDelays(delays: readonly number[]): number[] {
  const starts = [0];
  for (const ms of delays) starts.push(starts[starts.length - 1] + ms);
  return starts;
}

const starts = new WeakMap<Timeline, number[]>();

/** Each frame's start (ms) in its timeline, then its total length (memoised by timeline). */
export function frameStarts(t: Timeline): readonly number[] {
  let s = starts.get(t);
  if (!s) starts.set(t, (s = startsOfDelays(t.frames.map(f => f.ms))));
  return s;
}

/** Which of the first `count` frames, starting at `starts`, is shown `ms` after the start (0 ≤ ms < the length): the
 *  last one that has started. */
export function frameAtMs(starts: readonly number[], count: number, ms: number): number {
  let lo = 0;
  let hi = count - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (starts[mid] <= ms) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The same span (both null, or the same frames). */
export const sameSpan = (a: Layer['span'], b: Layer['span']): boolean =>
  a === b || JSON.stringify(a) === JSON.stringify(b);

/** Where a layer is visible, as frame indices: 'all', 'none' (an empty span), or its bounds (included). */
export type SpanIndices = 'all' | 'none' | { from: number; to: number };

export function spanIndices(doc: DrawDocument, layer: Layer): SpanIndices {
  const s = layer.span;
  if (s === null) return 'all';
  if (!('from' in s)) return 'none';
  const from = frameIndex(doc, s.from);
  const to = frameIndex(doc, s.to);
  return from < 0 || to < 0 || from > to ? 'none' : { from, to };
}

/** The layer with its span stretched to cover frames `from` to `to` (indices, both included): a layer on every frame
 *  is unchanged, an empty span becomes `from` → `to` (« Faire évoluer », « Enchaîner »: visible all its evolution). */
export function coverSpan(doc: DrawDocument, layer: Layer, from: number, to: number): Layer {
  const s = spanIndices(doc, layer);
  const frames = framesOf(doc);
  if (s === 'all' || !frames[from] || !frames[to]) return layer;
  const [a, b] = s === 'none' ? [from, to] : [Math.min(s.from, from), Math.max(s.to, to)];
  if (s !== 'none' && a === s.from && b === s.to) return layer;
  return { ...layer, span: { from: frames[a].id, to: frames[b].id } };
}

/** Is the layer shown on frame `index` (a still document: when it is not hidden)? */
export function visibleAt(doc: DrawDocument, layer: Layer, index: number): boolean {
  if (layer.hidden) return false;
  if (!doc.timeline) return true;
  const s = spanIndices(doc, layer);
  return s === 'all' || (s !== 'none' && s.from <= index && index <= s.to);
}

/** Does what the layer shows change from frame to frame of its level: an animated layer, an evolving one, a
 *  composition in an animated level? (A mix of such a layer is baked frame by frame — M9c; until then refused.) */
export const variesInTime = (view: DrawDocument, l: Layer): boolean =>
  l.kind === 'frames' || l.motion !== null || (l.kind === 'comp' && view.timeline !== null);

/** The total length of these frames or delays (ms). */
export const totalOf = (frames: readonly { ms: number }[]): number => frames.reduce((t, f) => t + f.ms, 0);

/** The refusal of a timeline made of `frames`, or null when it holds in the limits. */
export function timelineRefusal(frames: readonly Frame[], anim: AnimLimits): Refusal | null {
  const count = frames.length;
  const ms = totalOf(frames);
  if (count > anim.frames) return { kind: 'frames', limit: anim.frames, count };
  if (ms > anim.ms) return { kind: 'duration', limit: anim.ms, ms };
  return null;
}

/** A delay of an imported animation: 10 ms or less is read as 100 ms (what browsers show), then brought into the
 *  limits (`clampDelay`'s rule: by the step, from min to max). */
export const importDelay = (ms: number, anim: AnimLimits) =>
  clampDelay(Number.isFinite(ms) && ms > 10 ? ms : 100, anim);
