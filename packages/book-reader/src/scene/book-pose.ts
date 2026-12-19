// The book placed for the leaves' state (T-007): the leaves that curl where `leafPoses` puts them (a resting sheet on
// the top of its block, the others hidden under it, the top ones meeting at the binding; a turning one curled and
// held there; a soft cover's leaves under their block or on its top), given to their materials; the boards turned
// about the spine (rigid, T-024); the spine bowed between them; a perfect bound one's flat spine between its covers;
// a stapled book's fold and staples; the blocks at their shown heights (they settle in 150 ms after a turn; none on a
// side every sheet is leaving: the endpaper shows under them as a page does), the higher one dipping into the gutter
// with its top page; the turning page's shadow given to the pages below.
import { bindingZ, leafCurls, leafWidth } from '../book/layout.js';
import { curlFrame, liftAngle } from '../curl/curl.js';
import { clamp } from '../math.js';
import { turnProgress, type Turn } from '../turns/flipper.js';
import { blockSheets, leafPoses, openness, turnCurl, type LeavesState } from '../turns/leaf-pose.js';
import { curledLeaves, type BlockMesh, type BookMeshes } from './book-mesh.js';
import { poseFold } from './fold.js';
import { bendStrip } from './strip.js';
import { poseStaples } from './staples.js';
import type { SharedUniforms } from './shaders.js';

export interface Pose extends LeavesState {
  /** Portrait: the page not looked at, dimmed (0 → 1). */
  dim: { left: number; right: number };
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

export function poseBook(b: BookMeshes, shared: SharedUniforms, pose: Pose): void {
  const d = b.dims;
  const { flipper: f } = pose;
  const turning = new Map(f.turns.map(t => [t.leaf, t]));
  const meshes = new Map(curledLeaves(b));
  for (const l of leafPoses(d, pose)) {
    const mesh = meshes.get(l.leaf);
    if (!mesh) continue;
    const u = mesh.material.mph;
    u.uDim.value = l.curl ? 0 : l.side === -1 ? pose.dim.left : pose.dim.right;
    u.uDive.value = l.dive;
    u.uDiveReach.value = l.reachCm;
    u.uRise.value = l.rise;
    u.uReach.value = l.reach;
    mesh.visible = l.visible;
    mesh.position.z = l.z;
    u.uSide.value = l.side;
    const c = l.curl;
    u.uCurl.value = c ? 1 : 0;
    if (!c) {
      u.uLiftTurn.value = [1, 0];
      continue;
    }
    u.uG.value = [c.G.x, c.G.y];
    u.uT.value = [c.T.x, c.T.y];
    u.uR.value = c.R;
    const beta = liftAngle(c);
    u.uLiftTurn.value = [Math.cos(beta), Math.sin(beta)];
  }

  poseBoards(b, turning, f.left, pose.dim);
  poseSoftSpine(b);

  // the blocks, under their top pages: dipping with them into the gutter
  const open = openness(d, f);
  const bind = bindingZ(d, pose.shown);
  const block = (m: BlockMesh, count: number, sign: number) => {
    const h = count * d.ts - 0.01;
    m.visible = h > 0.005;
    m.scale.set(sign * d.W, d.H, Math.max(0.001, h));
    m.position.z = d.tc;
    const u = m.material.mph;
    u.uDrop.value = open * Math.min(0, bind - (d.tc + count * d.ts));
    u.uHeight.value = Math.max(0.001, h);
    u.uWidth.value = d.W;
    u.uReach.value = pose.gutterCm;
    u.uColumns.value = pose.segments[0];
  };
  const drawn = blockSheets(d, pose);
  block(b.blocks.left, drawn.left, -1);
  block(b.blocks.right, drawn.right, 1);
  const c = b.covers;
  if (b.staples && c.kind === 'soft')
    poseStaples(b.staples, d, f, pose.shown, {
      back: c.back.position.z,
      front: c.front.position.z,
      shown: !!c.fold?.visible,
    });

  // the turning page's shadow on the pages at rest
  const caster = [...f.turns].reverse().find(t => leafCurls(d, t.leaf));
  shared.uTurnOn.value = caster ? 1 : 0;
  if (caster) {
    const fr = curlFrame(turnCurl(d, pose, caster));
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
  bendStrip(c.spine, d.boardH, [bx, bz + d.pivot], [fx, fz + d.pivot], ROUND);
}

/** A perfect bound book's spine: flat, glued along the block; a stapled one's fold: a half round. From the back
 *  cover's binding edge to the front's (each where its leaf lies, the cover turning or not); under the open book, too
 *  narrow to show. */
function poseSoftSpine(b: BookMeshes): void {
  const c = b.covers;
  if (c.kind !== 'soft') return;
  const [back, front] = [c.back.position.z, c.front.position.z];
  if (c.spine) bendStrip(c.spine, b.dims.boardH, [0, back], [0, front], FLAT);
  if (c.fold) poseFold(c.fold, b.dims, back, front);
}

/** How a spine bows outward (a share of its width) and how far it stands off the block's edge (cm): a hard cover's
 *  rounds between its boards; a glued one is flat, its edges barely eased. */
const ROUND = { bow: 0.16, off: 0 };
const FLAT = { bow: 0.03, off: 0.006 };
