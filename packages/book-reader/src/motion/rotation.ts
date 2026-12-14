// The closed book turned by hand (spec § 4.6, T-053, F-157…F-159), pure: a horizontal drag turns the book (not the
// camera) about its vertical axis, all the way round, with inertia (exponential decay, half-life 250 ms); a vertical
// drag tilts it, ±25° at most. Let go within 30° of its face, it comes back to face the camera; further, it stays (the
// spine shown, say). Opening the book first brings it back to its face.
import type { RenderPreset } from '@slopesque/book';
import { clamp, deg, smoothDamp } from '../math.js';

export interface Rotation {
  yaw: number;
  pitch: number;
  /** Speeds (radians per second) while it coasts; null when a hand holds it. */
  spin: { yaw: number; pitch: number } | null;
  /** Coming back to its face (or held there for an opening). */
  returning: boolean;
  /** Speeds of the return's smoothing. */
  v: { yaw: number; pitch: number };
}

export const newRotation = (): Rotation => ({
  yaw: 0,
  pitch: 0,
  spin: null,
  returning: false,
  v: { yaw: 0, pitch: 0 },
});

/** Radians per pixel of drag. */
export const RADIANS_PER_PX = Math.PI / 400;
const RETURN_MS = 260;

export function rotateBy(r: Rotation, dx: number, dy: number, p: RenderPreset['rotation']): Rotation {
  const max = deg(p.maxTiltDeg);
  return {
    ...r,
    yaw: r.yaw + dx * RADIANS_PER_PX,
    pitch: clamp(r.pitch + dy * RADIANS_PER_PX, -max, max),
    spin: null,
    returning: false,
  };
}

/** Let go with the hand's speed (px/s). */
export const releaseRotation = (r: Rotation, vx: number, vy: number): Rotation => ({
  ...r,
  spin: { yaw: vx * RADIANS_PER_PX, pitch: vy * RADIANS_PER_PX },
  returning: false,
});

/** Back to its face (before an opening), whatever the angle: the nearest whole turn. */
export const faceCamera = (r: Rotation): Rotation => ({ ...r, spin: null, returning: true });

/** The angle from the face, in (−π, π]. */
export const fromFace = (yaw: number): number => {
  const a = ((yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a > Math.PI ? a - 2 * Math.PI : a;
};

export function stepRotation(r: Rotation, ms: number, p: RenderPreset['rotation']): Rotation {
  if (r.returning) {
    const goal = r.yaw - fromFace(r.yaw);
    const y = smoothDamp(r.yaw, goal, r.v.yaw, RETURN_MS, ms);
    const t = smoothDamp(r.pitch, 0, r.v.pitch, RETURN_MS, ms);
    const done = Math.abs(y.value - goal) < 1e-4 && Math.abs(t.value) < 1e-4;
    return done ? newRotation() : { ...r, yaw: y.value, pitch: t.value, v: { yaw: y.velocity, pitch: t.velocity } };
  }
  if (!r.spin) return r;
  const decay = Math.pow(0.5, ms / p.inertiaHalfLifeMs);
  const max = deg(p.maxTiltDeg);
  const spin = { yaw: r.spin.yaw * decay, pitch: r.spin.pitch * decay };
  const next = {
    ...r,
    yaw: r.yaw + ((r.spin.yaw + spin.yaw) / 2) * (ms / 1000),
    pitch: clamp(r.pitch + ((r.spin.pitch + spin.pitch) / 2) * (ms / 1000), -max, max),
    spin,
  };
  if (Math.abs(spin.yaw) > 0.05 || Math.abs(spin.pitch) > 0.05) return next;
  // coasted to a stop: back to its face when near it; its tilt always comes back
  const near = Math.abs(fromFace(next.yaw)) < deg(p.faceSnapDeg);
  return near ? { ...next, spin: null, returning: true } : { ...next, spin: null, returning: false, pitch: next.pitch };
}

/** Turned away from its face (a click would first bring it back). */
export const turnedAway = (r: Rotation): boolean => Math.abs(fromFace(r.yaw)) > 1e-3 || Math.abs(r.pitch) > 1e-3;

export const rotationIdle = (r: Rotation): boolean => !r.spin && !r.returning;
