// The hand that holds a page (spec « Page courbée là où on la prend », the drag's feel), pure: where the turn's pointer
// goes for the hand's place, in the leaf's frame (x from the binding). The page is taken by its edge at the hand's
// height — a hand on the page's outer half moves the edge as it moves, so that no part of the page beyond the hand
// flips over at once —; it moves only past a dead zone, and only toward the binding (pulling outward keeps the page
// flat); the fold slants as the hand does, but only as far as the page has come (a slanted fold at once would roll a
// corner up at once). The engine then follows this target smoothly (the flipper's `followMs`).
import { clamp, type Vec2 } from '../math.js';

export interface HandSettings {
  /** The distance toward the binding the hand moves before the page does (cm). */
  deadZone: number;
  /** How far the page comes before its fold may slant at 45° (cm). */
  slantRun: number;
}

/** A page held: the turn's grab and its pointer when taken (a lifted corner is taken where it is), the hand's point. */
export interface Hold {
  G: Vec2;
  T0: Vec2;
  hand: Vec2;
}

/** The part of a page a hand can take: its outer `zone` (0.5: the outer half), by the hand's x and the page's width. */
export const canGrab = (x: number, width: number, zone: number): boolean => x >= width * (1 - zone);

/** The turn's grab for a hand at `hand` on a page of width `width`: the edge, at the hand's height. */
export const edgeGrab = (hand: Vec2, width: number): Vec2 => ({ x: width, y: hand.y });

/** How far the page comes for the hand's pull `dx` toward the binding: nothing within the dead zone, then a smooth
 *  start (no step in its speed), then the hand's pace less 1.5 dead zones. */
export function pull(dx: number, deadZone: number): number {
  if (dx <= deadZone) return 0;
  if (deadZone <= 0) return dx;
  if (dx <= 2 * deadZone) return (dx - deadZone) ** 2 / (2 * deadZone);
  return dx - 1.5 * deadZone;
}

/** The turn's pointer for the hand at `at`. */
export function heldTarget(h: Hold, at: Vec2, s: HandSettings): Vec2 {
  const dx = h.hand.x - at.x;
  const e = pull(dx, s.deadZone);
  if (e <= 0) return h.T0;
  const dy = at.y - h.hand.y;
  const most = e * (s.slantRun > 0 ? Math.min(1, e / s.slantRun) : 1);
  return { x: h.T0.x - e, y: h.T0.y + clamp((dy * e) / dx, -most, most) };
}
