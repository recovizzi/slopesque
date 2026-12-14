// The camera's rig (spec § 4.6, T-050…T-056), pure: the box to frame for the book's state — the open spread
// (landscape), the page looked at (portrait), the cover it is closed on — followed while leaves turn (the same curve
// as the turn), then the frame smoothed toward it (critically damped: resize and orientation 300 ms, zoom 120 ms, the
// portrait pan 600 ms with its pull-back).
import { frameFor, type Box, type Frame } from '../camera/framing.js';
import type { BookDims } from '../book/layout.js';
import { clamp, easeInOutCubic, lerp, smoothDamp } from '../math.js';
import { turnProgress, type Flipper } from '../turns/flipper.js';

export type Focus = 'left' | 'right';

/** What a position shows in portrait when arriving on it by a turn in `dir` (forward: its left page). */
export function focusAfter(d: BookDims, position: number, dir: 1 | -1): Focus {
  if (position <= 1) return 'right';
  if (position >= d.leaves - 1) return 'left';
  return dir === 1 ? 'left' : 'right';
}

/** The box framed for a position: the cover (closed), the spread (landscape), the page looked at (portrait). */
export function boxFor(d: BookDims, position: number, portrait: boolean, focus: Focus): Box {
  const h = d.boardH / 2;
  if (position <= 0) return { x0: 0, x1: d.boardW, y0: -h, y1: h };
  if (position >= d.leaves) return { x0: -d.boardW, x1: 0, y0: -h, y1: h };
  if (!portrait) return { x0: -d.boardW, x1: d.boardW, y0: -h, y1: h };
  return focus === 'left' ? { x0: -d.boardW, x1: 0, y0: -h, y1: h } : { x0: 0, x1: d.boardW, y0: -h, y1: h };
}

const mixBox = (a: Box, b: Box, t: number): Box => ({
  x0: lerp(a.x0, b.x0, t),
  x1: lerp(a.x1, b.x1, t),
  y0: lerp(a.y0, b.y0, t),
  y1: lerp(a.y1, b.y1, t),
});

/** The box while leaves turn: from the state before the last turn to the state after it, along its progress. */
export function followBox(d: BookDims, f: Flipper, portrait: boolean, focus: Focus): Box {
  const lead = [...f.turns].reverse().find(t => t.motion.kind !== 'peel');
  if (!lead) return boxFor(d, f.left, portrait, focus);
  const before = lead.dir === 1 ? lead.leaf : lead.leaf + 1;
  const after = before + lead.dir;
  const from = boxFor(d, before, portrait, focus);
  const to = boxFor(d, after, portrait, focusAfter(d, after, lead.dir));
  return mixBox(from, to, easeInOutCubic(clamp(turnProgress(lead), 0, 1)));
}

export interface Rig {
  frame: Frame | null;
  v: { cx: number; cy: number; d: number; tilt: number };
  /** A portrait pan in progress: its time and length (the pull-back follows it). */
  pan: { t: number; ms: number } | null;
}

export const newRig = (): Rig => ({ frame: null, v: { cx: 0, cy: 0, d: 0, tilt: 0 }, pan: null });

export interface RigGoal {
  box: Box;
  cz: number;
  aspect: number;
  fovDeg: number;
  tiltDeg: number;
  fill: number;
}

/** The frame a goal asks for. */
export const goalFrame = (g: RigGoal): Frame =>
  frameFor({ box: g.box, tiltDeg: g.tiltDeg }, g.cz, g.aspect, g.fovDeg, g.fill);

/** The rig moved toward its goal for `ms` with this smoothing; the first frame jumps there. */
export function stepRig(r: Rig, goal: Frame, smoothMs: number, ms: number, pullback: number): Rig {
  if (!r.frame) return { ...r, frame: goal };
  let pan = r.pan;
  let d = goal.d;
  if (pan) {
    const t = pan.t + ms;
    // a light pull-back in the middle of the pan
    d = goal.d / lerp(1, pullback, Math.sin(Math.PI * clamp(t / pan.ms, 0, 1)));
    pan = t >= pan.ms ? null : { ...pan, t };
  }
  const time = r.pan ? r.pan.ms / 3 : smoothMs;
  const cx = smoothDamp(r.frame.cx, goal.cx, r.v.cx, time, ms);
  const cy = smoothDamp(r.frame.cy, goal.cy, r.v.cy, time, ms);
  const dd = smoothDamp(r.frame.d, d, r.v.d, time, ms);
  const tilt = smoothDamp(r.frame.tilt, goal.tilt, r.v.tilt, time, ms);
  return {
    frame: { cx: cx.value, cy: cy.value, cz: goal.cz, d: dd.value, tilt: tilt.value },
    v: { cx: cx.velocity, cy: cy.velocity, d: dd.velocity, tilt: tilt.velocity },
    pan,
  };
}

/** The rig at rest on its goal. */
export function rigSettled(r: Rig, goal: Frame): boolean {
  const f = r.frame;
  if (!f || r.pan) return false;
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  return near(f.cx, goal.cx) && near(f.cy, goal.cy) && near(f.d, goal.d) && near(f.tilt, goal.tilt);
}

/** A portrait pan started (left ↔ right of a spread). */
export const startPan = (r: Rig, ms: number): Rig => ({ ...r, pan: { t: 0, ms } });
