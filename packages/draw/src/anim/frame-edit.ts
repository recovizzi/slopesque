// Editing a frame of an evolution (openspec add-draw-motion, design.md § 5.2, § 6.2): no operation rewritten. The
// editor shows and edits a FRAME VIEW — the level where each evolving layer is MATERIALISED on that frame (its evolving
// fields its state there, `layerAt`; its `motion` the same object) —, its tools work on it as they always did, and
// their result goes through `settleFrameEdit` before it enters the document:
// - a materialised layer left as it was is the document's layer again;
// - a layer whose `motion` changed (an operation of the evolution, the strip reshaping it) is taken as it is, its
//   reflection of the « Début » made again;
// - otherwise its fields that do not evolve (mask, effects, strokes, cells, name, lock…) go to the layer, on every
//   frame; its evolving fields go: on a STEP, to that step (scope Image or Sélection: a rotation gesture turning the
//   passages around it, rotation.ts) or to every step (scope Toutes: position, scale and rotation as the whole motion,
//   any other field taking the new value at each step); on ANOTHER frame, to the whole motion when only the position,
//   the scale, a flip and the rotation changed — each step moved, scaled, flipped and turned the same, so the frame
//   shows exactly what the gesture left and no frame jumps —, else the refusal `between`. Never a step added.
// A shape edited with the Points tool on a step becomes a vector at every step.
import { poseOf, sameJson, vectorPose, withMotion } from './pose.js';
import { baseOf } from '../layers.js';
import type { OpResult } from '../op-result.js';
import type { DrawDocument, Layer, Motion, Path, Pose, Transform } from '../types.js';
import { byMeasure, layerAt, measureOf, stepIndices, type MotionOptions } from './motion.js';
import { mod360, turnStep } from './rotation.js';

/** What the strip's actions and an evolving layer's edits apply to (design.md § 12). */
export type StripScope = 'frame' | 'selection' | 'all';

/** Where an edit was made: the level's frame (null: a still level), the strip's scope, and a rotation gesture's
 *  signed cumulative angle (degrees, turns included; null: no rotation gesture). */
export interface FrameEdit {
  index: number | null;
  scope: StripScope;
  turned: number | null;
}

const views = byMeasure<DrawDocument, Map<number, DrawDocument>>();

/** The level seen on frame `index`: each evolving layer at its state there (memoised: the same measure, level and
 *  frame, the same view; no evolving layer, or a still level: the level itself). */
export function frameView(view: DrawDocument, index: number | null, o: MotionOptions = {}): DrawDocument {
  if (index === null || !view.timeline || !view.layers.some(l => l.motion)) return view;
  const byIndex = views(measureOf(o), view, () => new Map());
  let v = byIndex.get(index);
  if (!v) {
    const layers = view.layers.map(l => (l.motion ? layerAt(view, l, index, o) : l));
    v = layers.every((l, i) => l === view.layers[i]) ? view : { ...view, layers };
    byIndex.set(index, v);
  }
  return v;
}

/** An angle brought into (−180, 180]. */
const wrap180 = (x: number) => {
  const r = mod360(x);
  return r > 180 ? r - 360 : r;
};

/** The pose's fields but its placement (its transform's lock aside). */
const unplaced = (p: Pose) => ({ ...p, t: p.t.lockRatio });

/** Every step moved, scaled, flipped and turned as the transform went from `a` to `b` (turned by `turn`). */
function placed(m: Motion, a: Transform, b: Transform, turn: number): Motion {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const [fx, fy] = [b.scaleX / a.scaleX, b.scaleY / a.scaleY];
  const [flipX, flipY] = [a.flipX !== b.flipX, a.flipY !== b.flipY];
  if (!dx && !dy && fx === 1 && fy === 1 && !flipX && !flipY && !turn) return m;
  const keys = m.keys.map(k => {
    const t = k.pose.t;
    const moved: Transform = {
      ...t,
      x: t.x + dx,
      y: t.y + dy,
      rotation: turn ? mod360(t.rotation + turn) : t.rotation,
      scaleX: t.scaleX * fx,
      scaleY: t.scaleY * fy,
      flipX: t.flipX !== flipX,
      flipY: t.flipY !== flipY,
    };
    return { ...k, pose: { ...k.pose, t: moved } };
  });
  return { keys };
}

/** A vector step's paths after a change from `p` to `q` made on another step: each path's changed fields (paints,
 *  rule, points) taken; paths added or removed: the new list. */
function spreadItems(k: readonly Path[], p: readonly Path[], q: readonly Path[]): Path[] {
  const ids = (x: readonly Path[]) => x.map(i => i.id).join('\u0000');
  if (ids(p) !== ids(q) || ids(k) !== ids(q)) return q.slice();
  return k.map((path, i) => {
    const out = { ...path };
    for (const f of ['fill', 'stroke', 'rule', 'subpaths'] as const)
      if (!sameJson(p[i][f], q[i][f])) Object.assign(out, { [f]: q[i][f] });
    return out;
  });
}

/** A step's pose with the fields changed from `p` to `q` (other than the placement and a text's mode). */
function spreadPose<K extends Pose>(k: K, p: K, q: K): K {
  const out: K = { ...k };
  for (const f of Object.keys(q) as (keyof K)[]) {
    if (f === 'kind' || f === 't' || f === 'mode' || sameJson(p[f], q[f])) continue;
    out[f] = q[f];
  }
  if (out.kind === 'vector' && k.kind === 'vector' && p.kind === 'vector' && q.kind === 'vector')
    return { ...out, items: spreadItems(k.items, p.items, q.items) };
  return out;
}

/** A pose with the text mode of `like` (a pose read from a layer has none of its own). */
const withModeOf = (q: Pose, like: Pose): Pose =>
  q.kind === 'text' && like.kind === 'text' ? { ...q, mode: like.mode } : q;

/** The layer `r` as the document's kind (`d`'s): its own fields that do not evolve, carried over when the frame showed
 *  it as another kind (a shape between two sorts of shape is a vector there). */
function asDocKind(r: Layer, d: Layer): Layer {
  if (r.kind === d.kind) return r;
  const { id: _id, t: _t, opacity: _opacity, motion: _motion, ...own } = baseOf(r);
  return { ...d, ...own };
}

/** One evolving layer edited on a frame: its new state, or null for the refusal `between`. */
function settleLayer(view: DrawDocument, d: Layer, m: Layer, r: Layer, ctx: FrameEdit, o: MotionOptions): Layer | null {
  const motion = d.motion!;
  const step = ctx.index === null ? -1 : stepIndices(view, d).indexOf(ctx.index);
  const morphing = m.kind !== d.kind;
  const base = morphing && r.kind === m.kind ? asDocKind(r, d) : r;
  const kindChanged = r.kind !== m.kind;
  let P = poseOf(m);
  const Q = poseOf(r);
  const turn = ctx.turned ?? (Q.t.rotation !== P.t.rotation ? wrap180(Q.t.rotation - P.t.rotation) : 0);
  if (!kindChanged && !turn && sameJson(P, Q)) return withMotion(base, motion);
  if (step < 0) {
    if (kindChanged || !sameJson(unplaced(P), unplaced(Q))) return null;
    const next = withMotion(base, placed(motion, P.t, Q.t, turn));
    // a text anchored on its alignment moves with its box's scale: the frame put back where the gesture left it
    const now = layerAt(view, next, ctx.index, o).t;
    const [ex, ey] = [Q.t.x - now.x, Q.t.y - now.y];
    if (Math.abs(ex) < 1e-9 && Math.abs(ey) < 1e-9) return next;
    return withMotion(base, placed(next.motion!, now, { ...now, x: Q.t.x, y: Q.t.y }, 0));
  }
  let keys = motion.keys;
  if (kindChanged) {
    keys = keys.map(k => ({ ...k, pose: vectorPose(k.pose, d.id) }));
    P = vectorPose(P, d.id);
  }
  if (ctx.scope === 'all') {
    const moved = placed({ keys }, P.t, Q.t, turn);
    const spread = moved.keys.map(k =>
      k.pose.kind === Q.kind && P.kind === Q.kind
        ? { ...k, pose: spreadPose(k.pose, P as typeof k.pose, Q as typeof k.pose) }
        : k,
    );
    return withMotion(base, { keys: spread });
  }
  const key = keys[step];
  const pose = withModeOf(Q, key.pose);
  keys = keys.slice();
  keys[step] = { ...key, pose: { ...pose, t: { ...pose.t, rotation: key.pose.t.rotation } } };
  return withMotion(base, turnStep({ keys }, step, turn));
}

/** The result of an operation made on the frame view `frame` (`frameView(view, ctx.index)`) settled into the level
 *  `view` (see the head comment); refused (`between`) when an evolving field changed on a frame that is not a step
 *  other than by the placement. */
export function settleFrameEdit(
  view: DrawDocument,
  frame: DrawDocument,
  result: DrawDocument,
  ctx: FrameEdit,
  o: MotionOptions = {},
): OpResult {
  if (result === frame) return { ok: true, doc: view };
  const docs = new Map(view.layers.map(l => [l.id, l]));
  const shown = new Map(frame.layers.map(l => [l.id, l]));
  const layers: Layer[] = [];
  for (const r of result.layers) {
    const d = docs.get(r.id);
    const m = shown.get(r.id);
    if (!d || !m) layers.push(r.motion ? withMotion(r, r.motion) : r);
    else if (r === m) layers.push(d);
    else if (!d.motion) layers.push(r);
    else if (r.motion !== m.motion)
      layers.push(withMotion(m.kind !== d.kind && r.kind === m.kind ? asDocKind(r, d) : r, r.motion));
    else {
      const s = settleLayer(view, d, m, r, ctx, o);
      if (!s) return { ok: false, refusal: { kind: 'between' } };
      layers.push(s);
    }
  }
  const same = layers.length === view.layers.length && layers.every((l, i) => l === view.layers[i]);
  const { layers: _r, ...rest } = result;
  const { layers: _f, ...was } = frame;
  if (same && sameFields(rest, was)) return { ok: true, doc: view };
  return { ok: true, doc: { ...result, layers: same ? view.layers : layers } };
}

/** The same objects field by field. */
function sameFields<T extends object>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).every(k => a[k] === b[k]);
}
