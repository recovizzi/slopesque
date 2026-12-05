// A composition's time in its parent (openspec add-draw-motion, design.md § 4; spec « Composition : le temps »): by
// the milliseconds, like a second imported GIF. At the parent's frame i, which starts at T_i, a composition visible
// from the start of its span (T_s; no span: 0) shows the frame of ITS timeline at t = T_i − T_s: « En boucle », t
// modulo its length; « Une fois », past its end, its last frame. In a still level, its first frame. No speed and no
// offset of its own: its start is its span, its speed is set inside (Durée…, Une image sur deux). The parent's
// timeline stays the only clock of the exports.
import type { CompLayer, DrawDocument, Timeline } from '../types.js';
import { spanIndices } from './timeline.js';

const starts = new WeakMap<Timeline, number[]>();

/** Each frame's start (ms), and the length after the last one (memoised by timeline). */
function startsOf(t: Timeline): number[] {
  let s = starts.get(t);
  if (!s) {
    s = [0];
    for (const f of t.frames) s.push(s[s.length - 1] + f.ms);
    starts.set(t, s);
  }
  return s;
}

/** The frame of a timeline shown at `ms` from its start (0 ≤ ms < its length). */
function frameAtMs(t: Timeline, ms: number): number {
  const s = startsOf(t);
  let lo = 0;
  let hi = t.frames.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (s[mid] <= ms) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** The time of the composition at the parent's frame `index` (ms from the start of its span; never below 0), null
 *  in a still level. */
function compTime(parent: DrawDocument, comp: CompLayer, index: number): number | null {
  if (!parent.timeline) return null;
  const s = startsOf(parent.timeline);
  const span = spanIndices(parent, comp);
  const from = typeof span === 'object' ? span.from : 0;
  const i = Math.max(0, Math.min(index, parent.timeline.frames.length - 1));
  return Math.max(0, s[i] - s[from]);
}

/** The index, in its own timeline, of the frame the composition shows at the parent's frame `index` (a still level,
 *  or `index` null: its first frame). */
export function compFrameAt(parent: DrawDocument, comp: CompLayer, index: number | null): number {
  const t = index === null ? null : compTime(parent, comp, index);
  if (t === null) return 0;
  const length = startsOf(comp.timeline)[comp.timeline.frames.length];
  if (comp.playback === 'once' && t >= length) return comp.timeline.frames.length - 1;
  return frameAtMs(comp.timeline, t % length);
}

/** What a composition's range bar says (spec « Composition : le temps »). */
export interface CompCoverage {
  /** The parent's frames, in its span, where a loop starts again (a notch each; « Une fois »: none). */
  restarts: number[];
  /** « Une fois »: the parent's first frame, in its span, past its end (its last frame held from there; null: it
   *  does not end there — it loops, or its span ends first). */
  end: number | null;
  /** Longer than its place: its span (or the parent's timeline) ends before its own length. */
  cut: boolean;
  /** Its frames no frame of the parent shows (« 3 images sautées »: it changes faster than its parent). */
  skipped: number;
}

/** The composition's coverage of its parent's frames (a still level: its first frame shown, nothing else). */
export function compCoverage(parent: DrawDocument, comp: CompLayer): CompCoverage {
  const count = comp.timeline.frames.length;
  const span = parent.timeline ? spanIndices(parent, comp) : 'none';
  if (!parent.timeline || span === 'none') return { restarts: [], end: null, cut: false, skipped: count - 1 };
  const { from, to } = span === 'all' ? { from: 0, to: parent.timeline.frames.length - 1 } : span;
  const length = startsOf(comp.timeline)[count];
  const s = startsOf(parent.timeline);
  const restarts: number[] = [];
  const shown = new Set<number>();
  let end: number | null = null;
  for (let i = from; i <= to; i++) {
    const t = s[i] - s[from];
    if (comp.playback === 'loop' && i > from && Math.floor(t / length) > Math.floor((s[i - 1] - s[from]) / length))
      restarts.push(i);
    if (comp.playback === 'once' && end === null && t >= length) end = i;
    shown.add(compFrameAt(parent, comp, i));
  }
  return { restarts, end, cut: s[to + 1] - s[from] < length, skipped: count - shown.size };
}
