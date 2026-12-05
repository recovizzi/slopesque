// Test helpers of the evolution (excluded from the build): layers with steps, levels to evolve them in.
import { makeShape, makeText, makeVector } from '../layers.js';
import { withMotion, poseOf } from './pose.js';
import { animated, ids } from './test-support.js';
import type { DrawDocument, Ease, Id, Layer, LayerOf, MotionKey, Path, PoseOf, Spin } from '../types.js';

/** A step of a test evolution: its frame, its pose edited from the layer's, its passage's options. */
export interface StepSpec<K extends Layer['kind']> {
  frame: Id;
  edit?: (p: PoseOf<K>) => PoseOf<K>;
  ease?: Ease;
  spin?: Spin;
  turns?: number;
}

/** The layer evolving through these steps (each pose: the layer's, edited), reflecting its first. */
export function evolve<L extends Layer>(l: L, steps: StepSpec<L['kind']>[]): L {
  const pose = poseOf(l) as PoseOf<L['kind']>;
  const keys = steps.map((s): MotionKey => ({
    frame: s.frame,
    pose: s.edit ? s.edit(pose) : pose,
    ease: s.ease ?? 'linear',
    spin: s.spin ?? 'cw',
    turns: s.turns ?? 0,
  }));
  return withMotion(l, { keys }) as L;
}

/** An animation of `n` frames of 100 ms (and its « Animation » layer) with `layers` on top. */
export function level(n: number, ...make: ((d: DrawDocument, f: Id[]) => Layer)[]): { doc: DrawDocument; f: Id[] } {
  const d = animated(n);
  const f = ids(d);
  return { doc: { ...d, layers: [...d.layers, ...make.map(m => m(d, f))] }, f };
}

/** The layer `id` of a document, of kind K. */
export function layerOf<K extends Layer['kind']>(doc: DrawDocument, id: Id, kind: K): LayerOf<K> {
  const l = doc.layers.find(x => x.id === id);
  if (l?.kind !== kind) throw new Error(`no ${kind} ${id}`);
  return l as LayerOf<K>;
}

/** The top layer of a document. */
export const top = (doc: DrawDocument): Layer => doc.layers[doc.layers.length - 1];

/** A red rectangle 100 × 50 at (100, 100), no outline. */
export const redRect = (d: DrawDocument) => ({
  ...makeShape(d, { shape: 'rect', w: 100, h: 50, strokeWidth: 0 }, { x: 100, y: 100 }),
  fill: '#ff0000ff',
});

/** A text « Score : 0 », left-aligned, at (200, 200). */
export const scoreText = (d: DrawDocument, text = 'Score : 0') =>
  makeText(d, { text, font: 'inter', size: 40, weight: 400, italic: false, align: 'left' }, { x: 200, y: 200 });

/** A closed hexagon path (radius 50, the first point at the top). */
export function hexagon(id = 'hex'): Path {
  const nodes = Array.from({ length: 6 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 3;
    return { p: { x: 50 * Math.cos(a), y: 50 * Math.sin(a) }, in: null, out: null, kind: 'corner' as const };
  });
  return { id, subpaths: [{ nodes, closed: true }], fill: '#0000ffff', stroke: null, rule: 'nonzero' };
}

export const vectorOf = (d: DrawDocument, items: Path[]) => makeVector(d, items, { x: 300, y: 300 });
