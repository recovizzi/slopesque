// The equivalence of the gutter's two copies, as the curl's (spec « Deux copies équivalentes de la courbure »): a
// leaf's height across the gutter (`mphGutterShape` of the leaves' shader against `gutterLift`) and a block's top
// dipping with its page (`mphBlockDip` of the blocks' shader against `blockDip`), run on the GPU over the width of a
// page for many shapes, read back and compared. The largest gap must stay under 1e-3 cm.
import type { WebGLRenderer } from 'three';
import { seeded } from '../math.js';
import { BLOCK_DIP } from '../scene/materials.js';
import { GUTTER } from '../scene/sheet-material.js';
import { blockDip } from '../turns/block-top.js';
import { gutterLift } from '../turns/leaf-pose.js';
import { gpuRunner } from './gpu-run.js';

export interface GutterShapeCheck {
  /** The largest gap between the GPU and the TypeScript (cm), over every point of every shape tried. */
  maxError: number;
  points: number;
  shapes: number;
  /** Where the largest gap is: which copy, the point, the shape, both results. */
  worst: { curve: 'leaf' | 'block'; x: number; shape: Record<string, number>; gpu: number; ts: number } | null;
}

/** A page's width (cm) and the points across it: both sides of the binding for a leaf, one for a block. */
const W = 21;
const POINTS = 256;

export function gutterEquivalence(renderer: WebGLRenderer, shapes = 24): GutterShapeCheck {
  const across = Array.from({ length: POINTS + 1 }, (_, i) => -W + (2 * W * i) / POINTS);
  const along = Array.from({ length: POINTS + 1 }, (_, i) => (W * i) / POINTS);
  const leafU = {
    uDive: { value: [0, 0] },
    uDiveReach: { value: 1 },
    uRise: { value: 0 },
    uReach: { value: 1 },
  };
  const blockU = {
    uDrop: { value: 0 },
    uHeight: { value: 1 },
    uWidth: { value: W },
    uReach: { value: 1 },
    uColumns: { value: 1 },
  };
  const leaf = gpuRunner(
    renderer,
    across.flatMap(x => [x, 0, 0, 0]),
    {
      head: GUTTER,
      body: 'vec3 pos = vec3(aIn.x, 0.0, 0.0);\n  vec3 normal = vec3(0.0, 0.0, 1.0);\n  mphGutterShape(pos, normal);\n  vOut = vec4(pos, 1.0);',
      uniforms: leafU,
    },
  );
  const block = gpuRunner(
    renderer,
    along.flatMap(x => [x, 0, 0, 0]),
    { head: BLOCK_DIP, body: 'vOut = vec4(mphBlockDip(aIn.x), 0.0, 0.0, 1.0);', uniforms: blockU },
  );
  const rand = seeded(11);
  let maxError = 0;
  let worst: GutterShapeCheck['worst'] = null;
  const compare = (curve: 'leaf' | 'block', x: number, shape: Record<string, number>, gpu: number, ts: number) => {
    const e = Math.abs(gpu - ts);
    if (e <= maxError) return;
    maxError = e;
    worst = { curve, x, shape, gpu, ts };
  };
  for (let s = 0; s < shapes; s++) {
    // a leaf: each side's height (cm) reached from the binding, a glued block's hump on every other shape
    const dive: [number, number] = [-1.5 * rand(), -1.5 * rand()];
    const diveReach = 0.3 + 3 * rand();
    const rise = s % 2 === 0 ? 0.4 * rand() : 0;
    const reach = 0.5 + 3 * rand();
    leafU.uDive.value = dive;
    leafU.uDiveReach.value = diveReach;
    leafU.uRise.value = rise;
    leafU.uReach.value = reach;
    const lifts = leaf.run();
    const leafShape = { diveRight: dive[0], diveLeft: dive[1], diveReach, rise, reach };
    across.forEach((x, i) =>
      compare('leaf', x, leafShape, lifts[4 * i + 2]!, gutterLift(x, dive, diveReach, rise, reach)),
    );
    // a block: its top's drop at the binding, reached as its top page's grid draws it
    const drop = -1.5 * rand();
    const blockReach = 0.3 + 3 * rand();
    const columns = 4 + Math.floor(44 * rand());
    blockU.uDrop.value = drop;
    blockU.uReach.value = blockReach;
    blockU.uColumns.value = columns;
    const dips = block.run();
    const blockShape = { drop, reach: blockReach, columns };
    along.forEach((x, i) => compare('block', x, blockShape, dips[4 * i]!, blockDip(x, drop, blockReach, W, columns)));
  }
  leaf.dispose();
  block.dispose();
  return { maxError, points: across.length + along.length, shapes, worst };
}
