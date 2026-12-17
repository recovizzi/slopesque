// The book placed for the leaves' state (T-007): a resting sheet on the top of its block, the others hidden under it;
// a turning sheet curled, its base going from its block to the other; the boards turned about the spine (rigid,
// T-024); the spine bowed between them; a soft cover's leaves curled like the sheets, on the ground under their block
// or on its top when the book is closed on them, a perfect bound one's flat spine between them; a stapled book's
// staples at its fold; the blocks at their shown heights (they settle in 150 ms after a turn); the turning page's
// shadow given to the pages below.
import type { RenderPreset } from '@slopesque/book';
import { leafCurls, leafKind, leafWidth, restZ, type BookDims } from '../book/layout.js';
import { curlFrame, curlParams, liftAngle, minCurlRadius } from '../curl/curl.js';
import { clamp, lerp, smoothstep } from '../math.js';
import { turnProgress, type Flipper, type Turn } from '../turns/flipper.js';
import { curledLeaves, SPINE_STEPS, type BookMeshes, type SpineMesh } from './book-mesh.js';
import { poseStaples } from './staples.js';
import type { SharedUniforms } from './shaders.js';

export interface Pose {
  flipper: Flipper;
  /** The blocks' sheets as shown (settling) and as they will be. */
  shown: { left: number; right: number };
  target: { left: number; right: number };
  curl: RenderPreset['curl'];
  segments: [number, number];
  /** Portrait: the page not looked at, dimmed (0 → 1). */
  dim: { left: number; right: number };
  /** A soft cover's curl, its radius times a page's (its leaf is stiffer). */
  stiffness: number;
  /** A perfect bound block's pages rising near the gutter (null: they lie flat). */
  rise: RenderPreset['perfectBound'] | null;
}

/** How open the book is (0 closed, 1 open), through the turn of a cover that opens or closes it. */
function openness(d: BookDims, f: Flipper): number {
  const closed = f.left <= 0 || f.left >= d.leaves;
  const cover = f.turns.find(t => t.motion.kind !== 'peel' && (t.leaf === 0 || t.leaf === d.leaves - 1));
  if (!cover) return closed ? 0 : 1;
  const p = clamp(turnProgress(cover), 0, 1);
  return closed ? p : 1 - p;
}

/** A board's angle: 0 on the right, π on the left. */
function boardAngle(t: Turn | undefined, onLeft: boolean): number {
  if (!t) return onLeft ? Math.PI : 0;
  const a = Math.acos(clamp(t.T.x / t.G.x, -1, 1));
  return t.dir === 1 ? a : Math.PI - a;
}

/** A point (x, z) turned by the board's angle about the pivot. */
const turnAbout = (x: number, z: number, a: number): [number, number] => [
  x * Math.cos(a) - z * Math.sin(a),
  x * Math.sin(a) + z * Math.cos(a),
];

/** A soft cover's height on a side: under its block (the ground), or on its top (the book closed on it). */
function softCoverZ(d: BookDims, leaf: number, onLeft: boolean, top: number): number {
  const above = (leaf === 0) !== onLeft;
  return above ? top + d.tc : 0;
}

export function poseBook(b: BookMeshes, shared: SharedUniforms, pose: Pose): void {
  const d = b.dims;
  const { flipper: f } = pose;
  const turning = new Map(f.turns.map(t => [t.leaf, t]));
  const minR = minCurlRadius(d.W, d.H, pose.segments);
  const zLeft = restZ(d, Math.max(pose.shown.left, pose.target.left));
  const zRight = restZ(d, Math.max(pose.shown.right, pose.target.right));
  // the tops of the stacks: the sheets at rest nearest to the turning ones
  const restingLeft = [...Array(d.leaves).keys()].filter(
    l => l < f.left && !turning.has(l) && leafKind(d, l) === 'sheet',
  );
  const restingRight = [...Array(d.leaves).keys()].filter(
    l => l >= f.left && !turning.has(l) && leafKind(d, l) === 'sheet',
  );
  const topLeft = restingLeft.length ? Math.max(...restingLeft) : -1;
  const topRight = restingRight.length ? Math.min(...restingRight) : -1;
  const order = (t: Turn) =>
    f.turns.filter(
      o => o.dir === t.dir && o.motion.kind !== 'peel' && (t.dir === 1 ? o.leaf < t.leaf : o.leaf > t.leaf),
    ).length;
  // a leaf's curl: a soft cover's stiffer (a wider radius)
  const curlOf = (t: Turn) =>
    curlParams({
      G: t.G,
      T: t.T,
      W: d.W,
      H: d.H,
      radiusRatio: pose.curl.radiusRatio * (leafKind(d, t.leaf) === 'sheet' ? 1 : pose.stiffness),
      liftRatio: pose.curl.liftRatio,
      landing: pose.curl.landing,
      minRadius: minR,
      settling: t.motion.kind === 'auto' || t.motion.kind === 'spring',
      side: t.dir,
    });

  const open = pose.rise ? openness(d, f) : 0;
  curledLeaves(b).forEach(([leaf, mesh]) => {
    const sheet = leafKind(d, leaf) === 'sheet';
    const u = mesh.material.mph;
    const t = turning.get(leaf);
    const onLeft = leaf < f.left;
    u.uDim.value = t ? 0 : onLeft ? pose.dim.left : pose.dim.right;
    // a turning leaf leaves its rise as it lifts and takes it again as it lands
    const p = t ? turnProgress(t) : 0;
    u.uRise.value = (pose.rise?.riseCm ?? 0) * open * (1 - smoothstep(0, 0.25, Math.min(p, 1 - p)));
    u.uReach.value = pose.rise?.reachCm ?? 1;
    if (!t) {
      // a soft cover stays drawn: its inside shows at the first and last spreads, its outside closed
      mesh.visible = !sheet || leaf === topLeft || leaf === topRight;
      u.uCurl.value = 0;
      u.uSide.value = onLeft ? -1 : 1;
      u.uLiftTurn.value = [1, 0];
      const z = onLeft ? zLeft : zRight;
      mesh.position.z = sheet ? z : softCoverZ(d, leaf, onLeft, z);
      return;
    }
    mesh.visible = true;
    const c = curlOf(t);
    u.uCurl.value = 1;
    u.uG.value = [c.G.x, c.G.y];
    u.uT.value = [c.T.x, c.T.y];
    u.uR.value = c.R;
    const beta = liftAngle(c);
    u.uLiftTurn.value = [Math.cos(beta), Math.sin(beta)];
    u.uSide.value = t.dir;
    const k = order(t);
    const right = restZ(d, pose.target.right - k);
    const left = restZ(d, pose.target.left - k);
    const [from, to] = sheet
      ? t.dir === 1
        ? [right, restZ(d, pose.target.left + 1 + k)]
        : [left, restZ(d, pose.target.right + 1 + k)]
      : t.dir === 1
        ? [softCoverZ(d, leaf, false, right), softCoverZ(d, leaf, true, left)]
        : [softCoverZ(d, leaf, true, left), softCoverZ(d, leaf, false, right)];
    mesh.position.z = lerp(from, to, smoothstep(0, 1, c.p)) + 0.002 * (k + 1);
  });

  poseBoards(b, turning, f.left, pose.dim);
  poseGluedSpine(b);

  // the blocks
  const block = (m: BookMeshes['blocks']['left'], count: number, sign: number) => {
    const h = count * d.ts - 0.01;
    m.visible = h > 0.005;
    m.scale.set(sign * d.W, d.H, Math.max(0.001, h));
    m.position.z = d.tc;
  };
  block(b.blocks.left, pose.shown.left, -1);
  block(b.blocks.right, pose.shown.right, 1);
  if (b.staples) poseStaples(b.staples, d, f, pose.target);

  // the turning page's shadow on the pages at rest
  const caster = [...f.turns].reverse().find(t => leafCurls(d, t.leaf));
  shared.uTurnOn.value = caster ? 1 : 0;
  if (caster) {
    const fr = curlFrame(curlOf(caster));
    shared.uTurnN.value = [fr.nx, fr.ny];
    shared.uTurnAxis.value = [fr.ax, fr.ay];
    shared.uTurnR.value = fr.R;
    shared.uTurnP.value = turnProgress(caster);
    shared.uTurnSide.value = caster.dir;
    shared.uTurnW.value = leafWidth(d, caster.leaf);
  }
}

/** A hard cover's boards turned about the spine (rigid), their endpapers dimmed with their side, the spine between. */
function poseBoards(b: BookMeshes, turning: Map<number, Turn>, left: number, dim: Pose['dim']): void {
  const d = b.dims;
  const c = b.covers;
  if (c.kind !== 'boards') return;
  const angles = [0, d.leaves - 1].map(leaf => boardAngle(turning.get(leaf), leaf < left));
  const [front, back] = angles as [number, number];
  c.front.hinge.position.set(0, 0, d.pivot);
  c.front.hinge.rotation.y = -front;
  c.front.board.position.z = d.tc + d.block - d.pivot;
  c.back.hinge.position.set(0, 0, d.pivot);
  c.back.hinge.rotation.y = -back;
  c.back.board.position.z = d.tc - d.pivot;
  c.front.endpaper.material.mph.uDim.value = dim.left;
  c.back.endpaper.material.mph.uDim.value = dim.right;
  const [fx, fz] = turnAbout(0, 2 * d.tc + d.block - d.pivot, front);
  const [bx, bz] = turnAbout(0, -d.pivot, back);
  spine(d, c.spine, [bx, bz + d.pivot], [fx, fz + d.pivot]);
}

/** A perfect bound book's spine: flat, glued along the block, from the back cover's binding edge to the front's (each
 *  where its leaf lies, the cover turning or not); under the open book, too narrow to show. */
function poseGluedSpine(b: BookMeshes): void {
  const c = b.covers;
  if (c.kind !== 'soft' || !c.spine) return;
  spine(b.dims, c.spine, [0, c.back.position.z], [0, c.front.position.z], FLAT);
}

/** How a spine bows outward (a share of its width) and how far it stands off the block's edge (cm): a hard cover's
 *  rounds between its boards; a glued one is flat, its edges barely eased. */
const ROUND = { bow: 0.16, off: 0 };
const FLAT = { bow: 0.03, off: 0.006 };

/** The spine's strip from the back cover's edge to the front's (x, z), bowed outward. */
function spine(
  d: BookDims,
  mesh: SpineMesh,
  from: [number, number],
  to: [number, number],
  shape: { bow: number; off: number } = ROUND,
): void {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  const span = Math.hypot(dx, dz);
  mesh.visible = span > 0.05;
  // outward: the chord turned by a quarter, toward −x for the closed book
  const ox = span > 0 ? -dz / span : -1;
  const oz = span > 0 ? dx / span : 0;
  const bulge = shape.bow * span;
  const cx = (from[0] + to[0]) / 2 + ox * bulge * 2;
  const cz = (from[1] + to[1]) / 2 + oz * bulge * 2;
  for (let i = 0; i <= SPINE_STEPS; i++) {
    const t = i / SPINE_STEPS;
    const u = 1 - t;
    const x = u * u * from[0] + 2 * u * t * cx + t * t * to[0] + ox * shape.off;
    const z = u * u * from[1] + 2 * u * t * cz + t * t * to[1] + oz * shape.off;
    // the tangent, turned outward: the normal
    const tx = 2 * u * (cx - from[0]) + 2 * t * (to[0] - cx);
    const tz = 2 * u * (cz - from[1]) + 2 * t * (to[1] - cz);
    const l = Math.hypot(tx, tz) || 1;
    for (const [k, y] of [
      [0, -d.boardH / 2],
      [1, d.boardH / 2],
    ] as const) {
      pos.setXYZ(2 * i + k, x, y, z);
      nor.setXYZ(2 * i + k, -tz / l, 0, tx / l);
    }
  }
  pos.needsUpdate = true;
  nor.needsUpdate = true;
  g.computeBoundingSphere();
}
