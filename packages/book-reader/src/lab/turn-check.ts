// The measures of a moment of the leaves, pure: sampled on each leaf's grid as its vertex shader places it
// (`leafPoint`). `under`: how far a turning leaf goes under the leaves at rest it lies over (the page below showing
// through it); `standing`: how high it stands over them (a turn settles when it comes down); `gap`: how far apart the
// leaves are at the binding (the two blocks' top pages, a turning leaf held there) — the gutter opening on what lies below. `movedBetween`: how far each leaf's points went since another
// moment (a jump when a turn lands). A scripted turn, sampled frame by frame, keeps them all small.
import { bindingZ, type BookDims } from '../book/layout.js';
import { leafPoint, leafPoses, openness, type LeafPose, type LeavesState } from '../turns/leaf-pose.js';

export interface LeavesCheck {
  /** The deepest a turning leaf goes under the leaves at rest beneath it (cm; ≤ 0: never). */
  under: number;
  /** The highest a turning leaf stands over the leaves at rest beneath it (cm; 0: none turning). */
  standing: number;
  /** The widest opening at the binding, an open book's (cm). */
  gap: number;
}

/** The grid sampled: columns across a leaf (closer near the binding), rows along it. */
const COLUMNS = 96;
const ROWS = 5;

/** A leaf's points, by column then row (book frame). */
function leafSamples(d: BookDims, l: LeafPose): { x: number; y: number; z: number }[] {
  const out = [];
  for (let i = 0; i <= COLUMNS; i++)
    for (let j = 0; j < ROWS; j++) out.push(leafPoint(d, l, d.W * (i / COLUMNS) ** 1.5, (d.H * (j + 0.5)) / ROWS));
  return out;
}

/** The top of the leaves at rest on a side at a distance `x` from the binding (−Infinity: none drawn there). */
function restTop(d: BookDims, rest: LeafPose[], x: number): number {
  let top = -Infinity;
  for (const l of rest) if (l.side === Math.sign(x) || x === 0) top = Math.max(top, leafPoint(d, l, Math.abs(x), 0).z);
  return top;
}

export function checkLeaves(d: BookDims, s: LeavesState): LeavesCheck {
  const poses = leafPoses(d, s).filter(l => l.visible);
  const rest = poses.filter(l => !l.curl);
  const turning = poses.filter(l => l.curl);
  let under = -Infinity;
  let standing = 0;
  for (const l of turning)
    for (const p of leafSamples(d, l)) {
      if (Math.abs(p.x) > d.W || Math.abs(p.x) < 1e-9) continue;
      const top = restTop(d, rest, p.x);
      under = Math.max(under, top - p.z);
      if (top > -Infinity) standing = Math.max(standing, p.z - top);
    }
  let gap = 0;
  if (openness(d, s.flipper) >= 1) {
    const bind = bindingZ(d, s.shown);
    // the two sides' top pages at the binding, and every sheet that turns there (a soft cover turns under its block)
    const sheet = (l: LeafPose) => l.leaf !== 0 && l.leaf !== d.leaves - 1;
    const left = rest.filter(l => l.side === -1 && sheet(l));
    const right = rest.filter(l => l.side === 1 && sheet(l));
    const at = (ls: LeafPose[]) => Math.max(...ls.map(l => leafPoint(d, l, 0, 0).z));
    if (left.length && right.length) gap = Math.abs(at(left) - at(right));
    for (const l of turning.filter(sheet)) gap = Math.max(gap, Math.abs(leafPoint(d, l, 0, 0).z - bind) - 3 * LAYERS);
  }
  return { under, standing, gap };
}

/** The leaves turning over one another at the binding: a few layers' room. */
const LAYERS = 0.002;

/** How far the points of each leaf (by leaf; of the leaves `only`, if given) went from one moment to the next (their
 *  `leafPoses`), the most (cm). */
export function movedBetween(
  d: BookDims,
  a: readonly LeafPose[],
  b: readonly LeafPose[],
  only?: readonly number[],
): number {
  const drawn = (poses: readonly LeafPose[]) => poses.filter(l => l.visible && (!only || only.includes(l.leaf)));
  const before = new Map(drawn(a).map(l => [l.leaf, leafSamples(d, l)]));
  let most = 0;
  for (const l of drawn(b)) {
    const was = before.get(l.leaf);
    if (!was) continue;
    leafSamples(d, l).forEach((p, i) => {
      const q = was[i]!;
      most = Math.max(most, Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z));
    });
  }
  return most;
}
