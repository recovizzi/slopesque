// The closed book turned by hand (spec § 4.6, T-053, F-157…F-159), pure: a horizontal drag turns the book (not the
// camera) about its vertical axis, all the way round, with inertia (exponential decay, half-life 250 ms); a vertical
// drag tilts it, ±25° at most. Once it stops within `faceSnapDeg` (25°) of a view on an axis — its cover, a side of its
// spine, its back cover; a soft cover has no spine: its cover and its back cover only — it settles squarely on that
// view, untilted, in a short eased move (at once under « reduce motion »): the cover or the back cover faces the
// camera, ready to be opened by its edge; further from every axis, it stays as it is. Opening the book first brings it
// back to its face.
import type { RenderPreset } from '@slopesque/book';
import { clamp, deg, easeInOutCubic, lerp } from '../math.js';

export interface Rotation {
  yaw: number;
  pitch: number;
  /** Speeds (radians per second) while it coasts; null when a hand holds it. */
  spin: { yaw: number; pitch: number } | null;
  /** Settling on a view on an axis, untilted: from where, to which yaw, for how long so far (ms); or null. */
  settle: { yaw: number; pitch: number; to: number; t: number } | null;
}

export const newRotation = (): Rotation => ({
  yaw: 0,
  pitch: 0,
  spin: null,
  settle: null,
});

/** Radians per pixel of drag. */
export const RADIANS_PER_PX = Math.PI / 400;
/** The settling's length. */
export const SETTLE_MS = 300;
const QUARTER = Math.PI / 2;

/** The angle between the views it settles on: a quarter turn (cover, spine, back cover, fore-edge), or a half turn
 *  for a book without a spine (cover, back cover). */
export const viewStep = (spine: boolean): number => (spine ? QUARTER : Math.PI);

export function rotateBy(r: Rotation, dx: number, dy: number, p: RenderPreset['rotation']): Rotation {
  const max = deg(p.maxTiltDeg);
  return {
    ...r,
    yaw: r.yaw + dx * RADIANS_PER_PX,
    pitch: clamp(r.pitch + dy * RADIANS_PER_PX, -max, max),
    spin: null,
    settle: null,
  };
}

/** Let go with the hand's speed (px/s). */
export const releaseRotation = (r: Rotation, vx: number, vy: number): Rotation => ({
  ...r,
  spin: { yaw: vx * RADIANS_PER_PX, pitch: vy * RADIANS_PER_PX },
  settle: null,
});

/** The angle from the face, in (−π, π]. */
export const fromFace = (yaw: number): number => {
  const a = ((yaw % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  return a > Math.PI ? a - 2 * Math.PI : a;
};

const settleOn = (r: Rotation, to: number): Rotation => ({
  ...r,
  spin: null,
  settle: { yaw: r.yaw, pitch: r.pitch, to, t: 0 },
});

/** Back to its face (before an opening), whatever the angle: the nearest whole turn. */
export const faceCamera = (r: Rotation): Rotation => settleOn(r, r.yaw - fromFace(r.yaw));

/** The view nearest to `yaw` (a multiple of `step`) when within `snapDeg` of it, else null. */
export function axisNear(yaw: number, snapDeg: number, step = QUARTER): number | null {
  const axis = Math.round(yaw / step) * step;
  return Math.abs(yaw - axis) < deg(snapDeg) ? axis : null;
}

/** Settled squarely on its back cover (a half turn): the reading turns the book over, facing the camera. */
export const onBackCover = (r: Rotation): boolean =>
  !r.settle && !r.spin && r.pitch === 0 && Math.abs(Math.abs(fromFace(r.yaw)) - Math.PI) < 1e-9;

export function stepRotation(
  r: Rotation,
  ms: number,
  p: RenderPreset['rotation'],
  reduced = false,
  spine = true,
): Rotation {
  const s = r.settle;
  if (s) {
    const t = s.t + ms;
    // settled: the yaw exactly on its view, within one turn (the face is 0)
    if (reduced || t >= SETTLE_MS) return { ...newRotation(), yaw: fromFace(s.to) };
    const k = easeInOutCubic(t / SETTLE_MS);
    return { ...r, yaw: lerp(s.yaw, s.to, k), pitch: lerp(s.pitch, 0, k), settle: { ...s, t } };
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
  // coasted to a stop: onto the view on an axis when near one, else it stays
  const axis = axisNear(next.yaw, p.faceSnapDeg, viewStep(spine));
  return axis === null ? { ...next, spin: null } : settleOn(next, axis);
}

/** Turned away from its face (a click would first bring it back). */
export const turnedAway = (r: Rotation): boolean => Math.abs(fromFace(r.yaw)) > 1e-3 || Math.abs(r.pitch) > 1e-3;

export const rotationIdle = (r: Rotation): boolean => !r.spin && !r.settle;
