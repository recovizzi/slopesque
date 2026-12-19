// Where each leaf that curls lies for the leaves' state (T-007), pure: a resting leaf on its block (a soft cover under
// it, or on its top when the book is closed on it), a turning one curled; in an open book, the top pages meeting at the
// binding (the higher block's dipping into the gutter) and a turning leaf held there; a glued block's pages rising
// near the gutter. `poseBook` gives these to the materials; `leafPoint` places a point of a leaf as their vertex
// shader does (curl, arch, gutter, rise, height), for the checks that sample a turn frame by frame.
import type { RenderPreset } from '@slopesque/book';
import { bindingZ, leafKind, restZ, sheetsBySide, type BookDims } from '../book/layout.js';
import { curlFrame, curlParams, curlVertex, minCurlRadius, type CurlFrame, type CurlParams } from '../curl/curl.js';
import { clamp, lerp, smoothstep } from '../math.js';
import { turnProgress, type Flipper, type Turn } from './flipper.js';

export interface LeavesState {
  flipper: Flipper;
  /** The blocks' sheets as shown (settling) and as they will be. */
  shown: { left: number; right: number };
  target: { left: number; right: number };
  curl: RenderPreset['curl'];
  segments: [number, number];
  /** A soft cover's curl, its radius times a page's (its leaf is stiffer). */
  stiffness: number;
  /** A perfect bound block's pages rising near the gutter (null: they lie flat). */
  rise: RenderPreset['perfectBound'] | null;
  /** How far from the binding the top pages of an open book reach their block's height (cm). */
  gutterCm: number;
}

export interface LeafPose {
  leaf: number;
  /** Drawn: a sheet on the top of its block or turning; a soft cover always. */
  visible: boolean;
  /** Its height at the binding, off the book's plane (cm). */
  z: number;
  /** Its right side's height and its left one's over the binding's (cm), reached `reachCm` from it. */
  dive: [number, number];
  reachCm: number;
  /** 1: lying or turning from the right; −1: from the left (mirrored). */
  side: 1 | -1;
  /** Its curl while it turns (null: flat). */
  curl: CurlParams | null;
  /** A glued block's rise near the gutter (cm) and where it settles from the binding (cm). */
  rise: number;
  reach: number;
}

/** The leaves' state of a reading (the engine's `Reading`), for a grid of `segments`. */
export function leavesOf(
  r: { d: BookDims; flipper: Flipper; shown: { left: number; right: number }; preset: RenderPreset },
  segments: [number, number],
): LeavesState {
  const d = r.d;
  return {
    flipper: r.flipper,
    shown: r.shown,
    target: sheetsBySide(d, r.flipper.left),
    curl: r.preset.curl,
    segments,
    // a soft cover's leaf is stiffer than a page; a hard cover's boards never curl
    stiffness: d.soft ? r.preset.softCover.stiffness : 1,
    // a perfect bound block, glued: its pages open less flat
    rise: d.soft && d.spined ? r.preset.perfectBound : null,
    gutterCm: r.preset.book.gutterCm,
  };
}

/** How open the book is (0 closed, 1 open), through the turn of a cover that opens or closes it. */
export function openness(d: BookDims, f: Flipper): number {
  const closed = f.left <= 0 || f.left >= d.leaves;
  const cover = f.turns.find(t => t.motion.kind !== 'peel' && (t.leaf === 0 || t.leaf === d.leaves - 1));
  if (!cover) return closed ? 0 : 1;
  const p = clamp(turnProgress(cover), 0, 1);
  return closed ? p : 1 - p;
}

/** A soft cover's height on a side: under its block (the ground), or on its top (the book closed on it). */
function softCoverZ(d: BookDims, leaf: number, onLeft: boolean, top: number): number {
  const above = (leaf === 0) !== onLeft;
  return above ? top + d.tc : 0;
}

/** The leaves that curl: the sheets (1…n) and a soft cover's two (0 and n + 1). */
const curlingLeaves = (d: BookDims): number[] =>
  [...Array(d.leaves).keys()].filter(l => d.soft || leafKind(d, l) === 'sheet');

/** A turning leaf's curl (a soft cover's stiffer: a wider radius). */
export function turnCurl(d: BookDims, s: LeavesState, t: Turn): CurlParams {
  return curlParams({
    G: t.G,
    T: t.T,
    W: d.W,
    H: d.H,
    radiusRatio: s.curl.radiusRatio * (leafKind(d, t.leaf) === 'sheet' ? 1 : s.stiffness),
    liftRatio: s.curl.liftRatio,
    landing: s.curl.landing,
    minRadius: minCurlRadius(d.W, d.H, s.segments),
    settling: t.motion.kind === 'auto' || t.motion.kind === 'spring',
    side: t.dir,
  });
}

/** The sheets at rest on a side, in order: not turning (nor lifted by a corner) — the leaves of its block. What the
 *  blocks draw, the top pages and the endpaper's checks all ask this. */
export function restingSheets(d: BookDims, f: Flipper, onLeft: boolean): number[] {
  const turning = new Set(f.turns.map(t => t.leaf));
  return [...Array(d.leaves).keys()].filter(
    l => l < f.left === onLeft && !turning.has(l) && leafKind(d, l) === 'sheet',
  );
}

/** The blocks' sheets as drawn: as shown (they settle after a turn), but none on a side where no sheet rests — every
 *  sheet there turning (or lifted by a corner): what lies under them shows as they leave, the endpaper as a page does,
 *  never a block's top in its place until the block has settled. */
export function blockSheets(d: BookDims, s: Pick<LeavesState, 'flipper' | 'shown'>): { left: number; right: number } {
  const rests = (onLeft: boolean) => restingSheets(d, s.flipper, onLeft).length > 0;
  return { left: rests(true) ? s.shown.left : 0, right: rests(false) ? s.shown.right : 0 };
}

/** A turning leaf's lift over the leaves it lies on, per leaf turning above it (cm). */
const LAYER = 0.002;

/** Every leaf that curls, posed: each drawn from the binding (`z`) to its sides' heights (`dive`), reached
 *  `gutterCm` from it — in an open book every top page meets the others at the binding, the higher block's dipping
 *  into the gutter, and a turning leaf keeps its place there, over the pages it leaves and the ones it reaches. */
export function leafPoses(d: BookDims, s: LeavesState): LeafPose[] {
  const f = s.flipper;
  const turning = new Map(f.turns.map(t => [t.leaf, t]));
  const zLeft = restZ(d, Math.max(s.shown.left, s.target.left));
  const zRight = restZ(d, Math.max(s.shown.right, s.target.right));
  // the tops of the stacks: the sheets at rest nearest to the turning ones
  const restingLeft = restingSheets(d, f, true);
  const restingRight = restingSheets(d, f, false);
  const topLeft = restingLeft.length ? Math.max(...restingLeft) : -1;
  const topRight = restingRight.length ? Math.min(...restingRight) : -1;
  const moving = (dir: 1 | -1) => f.turns.filter(o => o.dir === dir && o.motion.kind !== 'peel');
  // the turns ahead of this one (they left before it, they land under it)
  const order = (t: Turn) => moving(t.dir).filter(o => (t.dir === 1 ? o.leaf < t.leaf : o.leaf > t.leaf)).length;
  const open = openness(d, f);
  const bind = bindingZ(d, s.shown);
  const reachCm = s.gutterCm;
  return curlingLeaves(d).map(leaf => {
    const sheet = leafKind(d, leaf) === 'sheet';
    const t = turning.get(leaf);
    const onLeft = leaf < f.left;
    // a turning leaf keeps its rise: it lies on the rising pages where it is flat
    const rise = (s.rise?.riseCm ?? 0) * (s.rise ? open : 0);
    const reach = s.rise?.reachCm ?? 1;
    const flat = (z: number) => ({ z, dive: [0, 0] as [number, number], reachCm });
    if (!t) {
      const z = onLeft ? zLeft : zRight;
      const visible = !sheet || leaf === topLeft || leaf === topRight;
      // a soft cover lies under its block, or on its top when the book is closed on it: flat
      if (!sheet)
        return {
          leaf,
          visible,
          ...flat(softCoverZ(d, leaf, onLeft, z)),
          side: onLeft ? -1 : 1,
          curl: null,
          rise,
          reach,
        };
      const b = lerp(z, bind, open);
      return { leaf, visible, z: b, dive: [z - b, z - b], reachCm, side: onLeft ? -1 : 1, curl: null, rise, reach };
    }
    const c = turnCurl(d, s, t);
    const k = order(t);
    const above = Math.max(1, moving(t.dir).length) - k;
    // the side it leaves: over the leaves at rest there; the side it reaches: one sheet over its top
    const leaves = (t.dir === 1 ? zRight : zLeft) + LAYER * above;
    const reaches = Math.max(
      restZ(d, (t.dir === 1 ? s.target.left : s.target.right) + 1 + k),
      (t.dir === 1 ? zLeft : zRight) + LAYER * (k + 1),
    );
    const [from, to] = sheet
      ? [leaves, reaches]
      : t.dir === 1
        ? [softCoverZ(d, leaf, false, zRight) + LAYER, softCoverZ(d, leaf, true, zLeft)]
        : [softCoverZ(d, leaf, true, zLeft) + LAYER, softCoverZ(d, leaf, false, zRight)];
    const [right, left] = t.dir === 1 ? [from, to] : [to, from];
    const b = lerp(lerp(from, to, smoothstep(0, 1, c.p)), bind + LAYER * (k + 1), sheet ? open : 0);
    return { leaf, visible: true, z: b, dive: [right - b, left - b], reachCm, side: t.dir, curl: c, rise, reach };
  });
}

/** How far a side's height is reached from the binding: 0 there, 1 from `reach` on, smoothly (no step in slope). */
export const diveAt = (x: number, reach: number): number => {
  const u = Math.min(1, Math.abs(x) / Math.max(reach, 1e-6));
  return 1 - (1 - u) * (1 - u);
};

/** How far a leaf stands over its curl at `x` cm from the binding: its side's height (`dive`: the right's, the left's)
 *  reached `reachCm` from it, and a glued block's hump (`rise` at `reach` from it). The leaves' vertex shader's
 *  `mphGutterShape` (`sheet-material.ts`; checked against this on the GPU: `gutterEquivalence` of the lab). */
export function gutterLift(x: number, dive: readonly [number, number], reachCm: number, rise: number, reach: number) {
  let z = (x >= 0 ? dive[0] : dive[1]) * diveAt(x, reachCm);
  if (rise > 0) {
    const u = Math.abs(x) / reach;
    z += rise * u * Math.exp(1 - u);
  }
  return z;
}

/** A curl's frame, once per curl (a leaf is sampled at many points). */
const frames = new WeakMap<CurlParams, CurlFrame>();
function frameOf(c: CurlParams): CurlFrame {
  let f = frames.get(c);
  if (!f) frames.set(c, (f = curlFrame(c)));
  return f;
}

/** A point of a leaf (its frame: x from the binding, y from the bottom) placed in the book's (x from the binding,
 *  y from the pages' middle, z up): the same steps as the leaves' vertex shader (`sheet-material.ts`). */
export function leafPoint(d: BookDims, l: LeafPose, px: number, py: number): { x: number; y: number; z: number } {
  let x: number;
  let y = py;
  let z = 0;
  if (l.curl) {
    const v = curlVertex(px, py, frameOf(l.curl));
    [x, y, z] = [v.x, v.y, v.z];
  } else x = l.side * px;
  z += gutterLift(x, l.dive, l.reachCm, l.rise, l.reach);
  return { x, y: y - d.H / 2, z: z + l.z };
}
