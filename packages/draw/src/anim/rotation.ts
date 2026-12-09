// The rotation of an evolution (openspec add-draw-motion, design.md § 5.1): each passage has an EXPLICIT direction —
// « horaire » (`cw`: clockwise on the screen, where Fabric's angle grows, y down) or « antihoraire » — and whole
// turns; NEVER a hidden shortest path. From angle a to angle b (degrees, stored as they are, compared modulo 360) the
// travel is, clockwise, the gap from a to b counted that way (0 to 360) plus 360 per turn, anticlockwise the same the
// other way; a ≡ b with no turn: no rotation. A rotation gesture on a step adds its signed angle, measured during the
// gesture (turns included), to the travel arriving there and takes it from the one leaving; each passage's direction
// and turns are then read again from its travel (`T > 0`: horaire, `T < 0`: antihoraire, 0: the direction kept).
import { MAX_TURNS } from '../schema/motion.js';
import type { Motion, MotionKey, Spin } from '../types.js';

/** An angle in [0, 360) (a hair below 360 snapped to 0: float noise is not a turn; `normaliseAngle` keeps it). */
export function mod360(x: number): number {
  const r = ((x % 360) + 360) % 360;
  return r > 360 - 1e-9 ? 0 : r;
}

/** The travel of a passage from angle a to angle b (degrees, signed: > 0 clockwise). */
export function travel(a: number, b: number, spin: Spin, turns: number): number {
  return spin === 'cw' ? mod360(b - a) + 360 * turns : -(mod360(a - b) + 360 * turns);
}

/** The angle at eased progress e of a passage starting at `a` (never brought back into [0, 360): the engine draws
 *  any angle). */
export const angleAt = (a: number, travelled: number, e: number) => a + travelled * e;

/** A passage's direction and turns read from its travel T between angles a and b (T ≡ b − a modulo 360): T > 0
 *  clockwise, T < 0 anticlockwise, T = 0 the direction kept; turns = (|T| − the gap that way) / 360, capped. */
export function passageOf(T: number, a: number, b: number, kept: Spin): { spin: Spin; turns: number } {
  const spin: Spin = T > 1e-9 ? 'cw' : T < -1e-9 ? 'ccw' : kept;
  const gap = spin === 'cw' ? mod360(b - a) : mod360(a - b);
  const turns = Math.round((Math.abs(T) - gap) / 360);
  return { spin, turns: Math.max(0, Math.min(MAX_TURNS, turns)) };
}

/** The travel of passage k (from step k to step k + 1). */
export function passageTravel(keys: readonly MotionKey[], k: number): number {
  const a = keys[k];
  const b = keys[k + 1];
  return b ? travel(a.pose.t.rotation, b.pose.t.rotation, a.spin, a.turns) : 0;
}

/** The passage options of `key` for a travel T to the angle `to`, the travel capped at MAX_TURNS turns (the angles
 *  kept: what the gesture left on the screen stays). */
function retravelled(key: MotionKey, from: number, to: number, T: number): MotionKey {
  const { spin, turns } = passageOf(T, from, to, key.spin);
  return spin === key.spin && turns === key.turns ? key : { ...key, spin, turns };
}

/** A rotation gesture on step k: its angle turned by δ (signed, cumulative: several turns allowed), the passage
 *  arriving there travelling δ more, the one leaving δ less, each one's direction and turns read again (at most
 *  MAX_TURNS turns: the gesture stops there); the other steps unchanged. */
export function turnStep(motion: Motion, k: number, delta: number): Motion {
  const keys = motion.keys;
  const key = keys[k];
  if (!key || !delta) return motion;
  const angle = mod360(key.pose.t.rotation + delta);
  const next = keys.slice();
  next[k] = { ...key, pose: { ...key.pose, t: { ...key.pose.t, rotation: angle } } };
  if (k > 0) {
    const prev = keys[k - 1];
    next[k - 1] = retravelled(prev, prev.pose.t.rotation, angle, passageTravel(keys, k - 1) + delta);
  }
  if (k < keys.length - 1) {
    const T = passageTravel(keys, k) - delta;
    next[k] = retravelled(next[k], angle, keys[k + 1].pose.t.rotation, T);
  }
  return { keys: next };
}

/** What the canvas shows of passage k's rotation (the arc around the layer's centre): its start angle, its travel
 *  (signed), its direction and its whole turns (more than one turn: a circle and « 1 tour + 90° »). */
export interface RotationArc {
  from: number;
  travel: number;
  spin: Spin;
  turns: number;
}

export function rotationArc(motion: Motion, k: number): RotationArc | null {
  const a = motion.keys[k];
  if (!a || !motion.keys[k + 1]) return null;
  return { from: a.pose.t.rotation, travel: passageTravel(motion.keys, k), spin: a.spin, turns: a.turns };
}
