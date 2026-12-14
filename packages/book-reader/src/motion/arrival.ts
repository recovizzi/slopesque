// The arrival (spec § 4.7, T-060…T-064), pure: the book comes down from above the view turning once about its vertical
// axis, tilted at first and flat at the end, in 3 s; its shadow grows as it nears the ground; a light bounce as it
// lands. A click makes it end within 300 ms; « reduce motion »: a fade of 400 ms, no fall, no turn.
import type { RenderPreset } from '@slopesque/book';
import { clamp, deg, easeInOutSine, easeOutCubic } from '../math.js';

export interface ArrivalPose {
  /** Height above its place (cm), turn about its vertical axis, tilt (radians). */
  y: number;
  yaw: number;
  tilt: number;
  /** The contact shadow (0 → 1) and the book's opacity (the fade). */
  shadow: number;
  opacity: number;
  done: boolean;
}

export interface Arrival {
  /** Time since the start, ms; and, once skipped, the time it was skipped at and the progress then. */
  t: number;
  skip: { at: number; from: number } | null;
  reduced: boolean;
}

export const newArrival = (reduced: boolean): Arrival => ({ t: 0, skip: null, reduced });

const durationOf = (a: Arrival, p: RenderPreset['intro']) => (a.reduced ? p.fadeMs : p.durationMs);

/** The progress 0 → 1 (a skip runs the rest in `skipMs`). */
export function arrivalProgress(a: Arrival, p: RenderPreset['intro']): number {
  const d = durationOf(a, p);
  const plain = d <= 0 ? 1 : clamp(a.t / d, 0, 1);
  if (!a.skip) return plain;
  const k = clamp((a.t - a.skip.at) / p.skipMs, 0, 1);
  return a.skip.from + (1 - a.skip.from) * easeOutCubic(k);
}

export const advanceArrival = (a: Arrival, ms: number): Arrival => ({ ...a, t: a.t + ms });

export const skipArrival = (a: Arrival, p: RenderPreset['intro']): Arrival =>
  a.skip ? a : { ...a, skip: { at: a.t, from: arrivalProgress(a, p) } };

/** Where the book is at this point of its arrival; `viewHeight`: the height of the view at the book (cm). */
export function arrivalPose(a: Arrival, p: RenderPreset['intro'], viewHeight: number): ArrivalPose {
  const k = arrivalProgress(a, p);
  if (a.reduced) return { y: 0, yaw: 0, tilt: 0, shadow: k, opacity: k, done: k >= 1 };
  const fall = easeOutCubic(k);
  // a light bounce at the end: under its place, then back
  const bounce = p.landingBounce * viewHeight * Math.sin(Math.PI * clamp((k - 0.82) / 0.18, 0, 1)) * (k > 0.82 ? 1 : 0);
  const y = (1 - fall) * p.startOffsetScreens * viewHeight - bounce * 0.5;
  const yaw = -2 * Math.PI * p.turns * (1 - easeInOutSine(k));
  const tilt = deg(p.tiltStartDeg) * (1 - easeOutCubic(clamp(k * 1.15, 0, 1)));
  return { y, yaw, tilt, shadow: clamp((fall - 0.35) / 0.65, 0, 1), opacity: 1, done: k >= 1 };
}
