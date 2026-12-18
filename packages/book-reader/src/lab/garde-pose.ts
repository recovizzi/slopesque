// A garde checked by the book's pose, without drawing: wherever no sheet rests on it, neither its side's block nor a
// sheet at rest may be drawn over it — only a turning leaf, as over a page. And the witness of that check: the blocks
// posed by the rule they had when the garde seemed to load, at the sheets they show (the leaf leaving the garde still
// counted until the block had settled), so that a check can prove it still sees that defect.
import type { BookDims } from '../book/layout.js';
import type { BookEngine } from '../engine/engine.js';
import { curledLeaves, type BookMeshes } from '../scene/book-mesh.js';
import type { Flipper } from '../turns/flipper.js';
import { restingSheets } from '../turns/leaf-pose.js';

export type GardeSide = 'front' | 'back';

/** What is drawn over a garde lying open besides the turning leaves. */
export interface GardePose {
  /** Its side's block of pages is drawn. */
  block: boolean;
  /** The sheets at rest drawn on its side. */
  resting: number[];
}

/** A garde lying open on its side with no sheet resting on it: its cover neither closed nor turning. */
export function gardeOpen(d: BookDims, f: Flipper, side: GardeSide): boolean {
  const cover = side === 'front' ? 0 : d.leaves - 1;
  const onLeft = side === 'front';
  if (f.turns.some(t => t.leaf === cover) || cover < f.left !== onLeft || f.left <= 0 || f.left >= d.leaves)
    return false;
  return restingSheets(d, f, onLeft).length === 0;
}

/** What the posed meshes draw over a garde (null: it is not to be seen lying open). */
export function gardeCover(b: BookMeshes, f: Flipper, side: GardeSide): GardePose | null {
  const d = b.dims;
  if (!gardeOpen(d, f, side)) return null;
  const onLeft = side === 'front';
  const turning = new Set(f.turns.map(t => t.leaf));
  const resting = curledLeaves(b)
    .filter(([leaf, m]) => m.visible && leaf >= 1 && leaf <= d.sheets && !turning.has(leaf) && leaf < f.left === onLeft)
    .map(([leaf]) => leaf);
  return { block: (onLeft ? b.blocks.left : b.blocks.right).visible, resting };
}

/** The blocks posed again at the sheets they show, whether a sheet rests on them or not (the defect's rule): only
 *  their height and whether they are drawn, enough to cover the garde. */
export function poseOldBlocks(b: BookMeshes, shown: { left: number; right: number }): void {
  const d = b.dims;
  for (const [m, count] of [
    [b.blocks.left, shown.left],
    [b.blocks.right, shown.right],
  ] as const) {
    const h = count * d.ts - 0.01;
    m.visible = h > 0.005;
    m.scale.z = Math.max(0.001, h);
    m.material.mph.uHeight.value = Math.max(0.001, h);
  }
}

/** The engine's garde, by its pose at this frame. */
export function gardePose(e: BookEngine, side: GardeSide): GardePose | null {
  return gardeCover(e.meshes, e.reading.flipper, side);
}

/** The witness: every frame drawn from now on poses the blocks by the defect's rule, until the returned function puts
 *  the engine's own pose back. */
export function gardeWitness(e: BookEngine): () => void {
  const before = e.afterPose;
  e.afterPose = () => {
    before?.();
    poseOldBlocks(e.meshes, e.reading.shown);
  };
  return () => void (e.afterPose = before);
}
