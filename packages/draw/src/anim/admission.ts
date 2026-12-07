// The admission of an imported animation (animation.md § 1.6, spec draw-app « Animation : importer un GIF »): its
// delays read as the browsers show them (`importDelay`), then the profile's limits — the longest side, the frames,
// the length, the decoded pixels (frames × w × h; half on a modest device). Beyond, the reduction window offers,
// with their numbers (« 212 images, 640 × 360 → 150 images, 640 × 360 »): reduce the size (checked; down to
// `reducedSide`, never enlarged), keep one frame in two (delays summed: the same speed), and in any case cut after
// the frames that still fit. The side is always brought to the limit. Pure numbers: the web decodes at the plan's size.
import type { AnimLimits } from '../profile.js';
import { importDelay } from './timeline.js';

/** An animation as decoded: one picture's size and each picture's delay (ms, as read). */
export interface AnimInfo {
  w: number;
  h: number;
  delays: readonly number[];
}

/** A picture of the imported file kept as a frame: its index in the file, its delay (ms). */
export interface SourceFrame {
  index: number;
  ms: number;
}

export interface AnimFigures {
  w: number;
  h: number;
  frames: number;
  ms: number;
}

export type AnimExcess = 'side' | 'frames' | 'ms' | 'pixels';

/** The reduction window's two choices (the cut follows: whatever still does not fit). */
export interface ReductionChoice {
  resize: boolean;
  alternate: boolean;
}

export interface ReductionPlan {
  choice: ReductionChoice;
  /** What the animation becomes. */
  figures: AnimFigures;
  /** Cut after this many frames (of the frames kept by `alternate`); null: no cut. */
  cut: number | null;
  /** The pictures kept, in order, with their delays. */
  kept: SourceFrame[];
}

export type Admission =
  | { fits: true; figures: AnimFigures; kept: SourceFrame[] }
  | { fits: false; over: AnimExcess[]; figures: AnimFigures; plans: ReductionPlan[] };

const sum = (frames: readonly SourceFrame[]) => frames.reduce((t, f) => t + f.ms, 0);
const budgetOf = (anim: AnimLimits, modest: boolean) => (modest ? anim.modestPixels : anim.pixels);

/** The pictures with their delays as the project takes them. */
const sourceFrames = (info: AnimInfo, anim: AnimLimits): SourceFrame[] =>
  info.delays.map((d, index) => ({ index, ms: importDelay(d, anim) }));

/** One frame in two: each kept frame takes the next one's delay too (at most the longest delay). */
export function alternateFrames(frames: readonly SourceFrame[], anim: AnimLimits): SourceFrame[] {
  const out: SourceFrame[] = [];
  frames.forEach((f, k) => {
    if (k % 2 === 0) out.push({ ...f });
    else out[out.length - 1].ms = Math.min(anim.delay.max, out[out.length - 1].ms + f.ms);
  });
  return out;
}

/** How many first frames fit the frames, the length and (at w × h) the pixel budget; one at least. */
function fitting(frames: readonly SourceFrame[], px: number, anim: AnimLimits, budget: number): number {
  let n = 0;
  let ms = 0;
  while (n < frames.length && n < anim.frames && (n + 1) * px <= budget && ms + frames[n].ms <= anim.ms)
    ms += frames[n++].ms;
  return Math.max(1, Math.min(n, frames.length));
}

/** What the animation becomes with these choices. */
export function reduceAnimation(
  info: AnimInfo,
  choice: ReductionChoice,
  anim: AnimLimits,
  modest: boolean,
): ReductionPlan {
  const budget = budgetOf(anim, modest);
  let frames = sourceFrames(info, anim);
  if (choice.alternate) frames = alternateFrames(frames, anim);
  const long = Math.max(info.w, info.h);
  let k = Math.min(1, anim.side / long);
  if (choice.resize) {
    // the frames the count and the length let through, all of them at the size that holds them in the budget
    const n = fitting(frames, 0, anim, budget);
    const floor = Math.min(1, anim.reducedSide / long);
    k = Math.min(k, Math.max(floor, Math.sqrt(budget / (n * info.w * info.h))));
  }
  const w = k < 1 ? Math.max(1, Math.floor(info.w * k)) : info.w;
  const h = k < 1 ? Math.max(1, Math.floor(info.h * k)) : info.h;
  const n = frames.length ? fitting(frames, w * h, anim, budget) : 0;
  const kept = frames.slice(0, n);
  return { choice, figures: { w, h, frames: n, ms: sum(kept) }, cut: n < frames.length ? n : null, kept };
}

/** The plans offered, the default first (reduce the size), then with one frame in two, then the cut alone, then one
 *  frame in two alone. */
const CHOICES: readonly ReductionChoice[] = [
  { resize: true, alternate: false },
  { resize: true, alternate: true },
  { resize: false, alternate: false },
  { resize: false, alternate: true },
];

/** Does the imported animation fit the profile's limits (`modest`: `navigator.deviceMemory` ≤ 4)? If not, what goes
 *  past them and the reduction plans. */
export function admitAnimation(info: AnimInfo, anim: AnimLimits, modest: boolean): Admission {
  const kept = sourceFrames(info, anim);
  const figures = { w: info.w, h: info.h, frames: kept.length, ms: sum(kept) };
  const over: AnimExcess[] = [];
  if (Math.max(info.w, info.h) > anim.side) over.push('side');
  if (kept.length > anim.frames) over.push('frames');
  if (figures.ms > anim.ms) over.push('ms');
  if (kept.length * info.w * info.h > budgetOf(anim, modest)) over.push('pixels');
  if (!over.length) return { fits: true, figures, kept };
  return { fits: false, over, figures, plans: CHOICES.map(c => reduceAnimation(info, c, anim, modest)) };
}
