// Test helpers of the levels (excluded from the build): compositions, nested, in an animated project.
import { animated } from '../anim/test-support.js';
import { newId } from '../ids.js';
import { makeComp, makeShape } from '../layers.js';
import { poseOf } from '../anim/pose.js';
import type { CompLayer, DrawDocument, Id, Layer, Motion, Playback, Transform } from '../types.js';

/** A rectangle of the document (100 × 50 at x, y). */
export const rect = (doc: DrawDocument, x = 100, y = 100): Layer =>
  makeShape(doc, { shape: 'rect', w: 100, h: 50, strokeWidth: 2 }, { x, y });

/** A composition of `layers` and a timeline of `n` frames of `ms` (new ids). */
export function comp(doc: DrawDocument, layers: Layer[], n = 4, playback: Playback = 'loop', ms = 100): CompLayer {
  const frames = Array.from({ length: n }, () => ({ id: newId(), ms }));
  return makeComp(doc, { layers, timeline: { frames }, playback });
}

/** An animated project (`frames` frames) holding, on top, a chain of `depth` compositions, each with a rectangle and
 *  the next one (the deepest: a rectangle only); `path`: their ids from the project down. */
export function nested(depth = 3, frames = 12): { doc: DrawDocument; path: Id[] } {
  const doc = animated(frames);
  let inner: CompLayer | null = null;
  const path: Id[] = [];
  for (let i = 0; i < depth; i++) {
    const layers: Layer[] = [rect(doc, 100 + 10 * i, 100)];
    if (inner) layers.push(inner);
    inner = comp(doc, layers, 4);
    path.unshift(inner.id);
  }
  return { doc: { ...doc, layers: [...doc.layers, inner!] }, path };
}

/** A two-step evolution of `l` (frames `a` and `b`; the end's transform patched), the layer reflecting the first. */
export function evolving<L extends Layer>(l: L, a: Id, b: Id, end: Partial<Transform> = {}): L {
  const start = poseOf(l);
  const keys: Motion['keys'] = [
    { frame: a, pose: start, ease: 'smooth', spin: 'cw', turns: 0 },
    { frame: b, pose: { ...start, t: { ...start.t, ...end } }, ease: 'smooth', spin: 'cw', turns: 0 },
  ];
  return { ...l, motion: { keys } };
}
