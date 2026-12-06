// An evolution's length in seconds or in frames (openspec add-draw-motion, decision 25, choice 33; spec « Évolution :
// faire évoluer un calque », « enchaîner »): the rate of frames of a delay (the frequency chosen when « Faire évoluer »
// added them — 10, 15 or 25 per second, MOTION_FPS —, else 1000 / delay to a tenth), a length's frames (whole) and the
// same length said in another unit (seconds to two decimals), clamped within the frames a window allows.
import { MOTION_FPS } from './motion.js';

export type LengthUnit = 's' | 'frames';

/** The frames per second of frames of `ms` (100 ms: 10; 70 ms: 15, as chosen; 80 ms: 12.5). 0: no delay. */
export function frameRate(ms: number): number {
  const chosen = MOTION_FPS.find(f => f.ms === ms);
  if (chosen) return chosen.fps;
  return ms > 0 ? Math.round(10000 / ms) / 10 : 0;
}

/** The whole frames of a length `value` in `unit` at `fps` (2 s at 10 per second: 20). */
export function lengthFrames(value: number, unit: LengthUnit, fps: number): number {
  return Math.round(unit === 'frames' ? value : value * fps);
}

/** `frames` said in `unit` at `fps`: themselves, or seconds to two decimals (1 frame at 15 per second: 0.07 s). */
export function framesIn(frames: number, unit: LengthUnit, fps: number): number {
  return unit === 'frames' || !(fps > 0) ? frames : Math.round((frames / fps) * 100) / 100;
}

/** A length switched from `from` to `to` at `fps`: its frames clamped within [min, max], said in `to`. */
export function switchLength(
  value: number,
  from: LengthUnit,
  to: LengthUnit,
  fps: number,
  { min, max }: { min: number; max: number },
): number {
  const n = Number.isFinite(value) ? lengthFrames(value, from, fps) : min;
  return framesIn(Math.min(Math.max(n, min), Math.max(min, max)), to, fps);
}
