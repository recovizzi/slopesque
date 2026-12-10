// Editing a frame of an evolution (openspec add-draw-motion, design.md § 5.2, § 6.2): no operation rewritten. The
// editor shows and edits a FRAME VIEW — the level where each evolving layer is MATERIALISED on that frame (its evolving
// fields its state there, `layerAt`; its `motion` the same object) —, its tools work on it as they always did, and
// their result goes through `settleFrameEdit` before it enters the document. It takes the level, the frame and the
// result, and finds the frame view again itself: the view's identity is a memo (on a « Début », and on every frame
// before it, the layer is itself, and the view may be the level itself), never a sign that nothing evolves there:
// - a materialised layer left as it was is the document's layer again;
// - a layer whose `motion` changed (an operation of the evolution, the strip reshaping it) is taken as it is, its
//   reflection of the « Début » made again;
// - otherwise its fields that do not evolve (mask, effects, strokes, cells, name, lock…) go to the layer, on every
//   frame; its evolving fields go: with the scope Toutes (or « Déplacer toute l'évolution », which the editor passes
//   as it), to the whole evolution, on a step as on any frame — each step moved, scaled, flipped and turned the same,
//   so the frame shows exactly what the gesture left and no frame jumps, any other field taking the new value at each
//   step —; else, on a STEP, to that step (a rotation gesture turning the passages around it, rotation.ts); on ANOTHER
//   frame, to a step PUT there (frame-step.ts: the passage cut in two, or a new « Début » / « Fin »), holding the
//   state the frame showed with what the edit changed; 8 steps already: the refusal `steps`.
// A shape edited with the Points tool on a step becomes a vector at every step; a shape between two sorts of shape (a
// vector there) given a step there becomes one too, the step holding the vector the frame showed.
import { poseOf, sameJson, vectorPose, withMotion } from './pose.js';
import { baseOf } from '../layers.js';
import type { OpResult } from '../op-result.js';
import { MAX_KEYS } from '../schema/motion.js';
import type { DrawDocument, Layer, Motion, MotionKey, Path, Pose, Transform } from '../types.js';
import { putStep, spanOverSteps, vectorSteps } from './frame-step.js';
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

/** Does a layer of the level evolve (an animated level, an evolution on one of its layers)? */
const evolves = (view: DrawDocument) => !!view.timeline && view.layers.some(l => l.motion);

/** The level seen on frame `index`: each evolving layer at its state there (memoised: the same measure, level and
 *  frame, the same view; no evolving layer, a still level, or every evolving layer on or before its « Début » there:
 *  the level itself — an identity that says nothing of whether an edit there must be settled). */
export function frameView(view: DrawDocument, index: number | null, o: MotionOptions = {}): DrawDocument {
  if (index === null || !evolves(view)) return view;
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

/** The transform `t` moved, scaled, flipped and turned as `a` went to `b` (turned by `turn`): `t` being `a`, exactly
 *  `b`'s place and size. */
function moveTransform(t: Transform, a: Transform, b: Transform, turn: number): Transform {
  const along = (v: number, from: number, to: number, f: (v: number) => number) => (v === from ? to : f(v));
  return {
    ...t,
    x: along(t.x, a.x, b.x, v => v + b.x - a.x),
    y: along(t.y, a.y, b.y, v => v + b.y - a.y),
    rotation: turn ? mod360(t.rotation + turn) : t.rotation,
    scaleX: along(t.scaleX, a.scaleX, b.scaleX, v => (v * b.scaleX) / a.scaleX),
    scaleY: along(t.scaleY, a.scaleY, b.scaleY, v => (v * b.scaleY) / a.scaleY),
    flipX: t.flipX !== (a.flipX !== b.flipX),
    flipY: t.flipY !== (a.flipY !== b.flipY),
  };
}

/** Every step moved, scaled, flipped and turned as the transform went from `a` to `b` (turned by `turn`). */
function placed(m: Motion, a: Transform, b: Transform, turn: number): Motion {
  const still = a.x === b.x && a.y === b.y && a.scaleX === b.scaleX && a.scaleY === b.scaleY;
  if (still && a.flipX === b.flipX && a.flipY === b.flipY && !turn) return m;
  return { keys: m.keys.map(k => ({ ...k, pose: { ...k.pose, t: moveTransform(k.pose.t, a, b, turn) } })) };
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

/** Does the edit from `p` to `q` change a vector's paths (a shape between two sorts, shown as a vector, edited)? */
const pathsChanged = (p: Pose, q: Pose) => p.kind === 'vector' && q.kind === 'vector' && !sameJson(p.items, q.items);

/** A step's pose `k` with what changed from `p` to `q`: its fields (`spreadAll`) and its placement, moved, scaled
 *  and flipped as `p`'s went to `q`'s (its rotation kept: `turnStep` turns it). */
function carried(k: Pose, p: Pose, q: Pose): Pose {
  const lockRatio = p.t.lockRatio === q.t.lockRatio ? k.t.lockRatio : q.t.lockRatio;
  return { ...spreadAll(k, p, q), t: { ...moveTransform(k.t, p.t, q.t, 0), lockRatio } };
}

const spreadOpacity = (k: Pose, p: Pose, q: Pose) => (p.opacity === q.opacity ? k.opacity : q.opacity);

/** The whole evolution changed as the frame went from `P` to `Q`: every step moved, scaled, flipped and turned the
 *  same, its other changed fields taken by every step (scope « Toutes », « Déplacer toute l'évolution »); on a frame
 *  that is not a step, put back exactly where the gesture left it (a text anchored on its alignment moves with its
 *  box's scale). */
function wholeMotion(
  view: DrawDocument,
  base: Layer,
  keys: readonly MotionKey[],
  P: Pose,
  Q: Pose,
  turn: number,
  at: number | null,
  o: MotionOptions,
): Layer {
  const moved = placed({ keys: keys.slice() }, P.t, Q.t, turn);
  const next = withMotion(base, { keys: moved.keys.map(k => ({ ...k, pose: spreadAll(k.pose, P, Q) })) });
  if (at === null) return next;
  const now = layerAt(view, next, at, o).t;
  const [ex, ey] = [Q.t.x - now.x, Q.t.y - now.y];
  if (Math.abs(ex) < 1e-9 && Math.abs(ey) < 1e-9) return next;
  return withMotion(base, placed(next.motion!, now, { ...now, x: Q.t.x, y: Q.t.y }, 0));
}

/** A step's pose with the fields changed from `p` to `q` but the placement (another kind: its opacity). */
const spreadAll = (k: Pose, p: Pose, q: Pose): Pose =>
  k.kind === p.kind && p.kind === q.kind ? spreadPose(k, p, q) : { ...k, opacity: spreadOpacity(k, p, q) };

/** One evolving layer edited on a frame: its new state, or `full` (a step to put, 8 already: the refusal `steps`). */
function settleLayer(
  view: DrawDocument,
  d: Layer,
  m: Layer,
  r: Layer,
  ctx: FrameEdit,
  o: MotionOptions,
): Layer | 'full' {
  const motion = d.motion!;
  let step = ctx.index === null ? -1 : stepIndices(view, d).indexOf(ctx.index);
  const morphing = m.kind !== d.kind;
  const base = morphing && r.kind === m.kind ? asDocKind(r, d) : r;
  const kindChanged = r.kind !== m.kind;
  let P = poseOf(m);
  const Q = poseOf(r);
  const turn = ctx.turned ?? (Q.t.rotation !== P.t.rotation ? wrap180(Q.t.rotation - P.t.rotation) : 0);
  if (!kindChanged && !turn && sameJson(P, Q)) return withMotion(base, motion);
  const whole = ctx.scope === 'all' || ctx.index === null;
  let keys = motion.keys;
  // a step shown as a vector (the Points tool; a shape between two sorts given a step, or its paths edited)
  if (kindChanged || (morphing && (!whole || pathsChanged(P, Q)))) {
    keys = vectorSteps(view, d, whole ? null : ctx.index);
    P = vectorPose(P, d.id);
  }
  if (whole) return wholeMotion(view, base, keys, P, Q, turn, step < 0 ? ctx.index : null, o);
  if (step >= 0) {
    const key = keys[step];
    const pose = withModeOf(Q, key.pose);
    const next = keys.slice();
    next[step] = { ...key, pose: { ...pose, t: { ...pose.t, rotation: key.pose.t.rotation } } };
    return withMotion(base, turnStep({ keys: next }, step, turn));
  }
  const put = putStep(view, keys === motion.keys ? d : withMotion(d, { keys }), ctx.index!, o);
  if (put === 'full') return put;
  if (!put) return wholeMotion(view, base, keys, P, Q, turn, ctx.index, o);
  step = put.step;
  const next = put.motion.keys.slice();
  next[step] = { ...next[step], pose: carried(next[step].pose, P, Q) };
  return spanOverSteps(view, withMotion(base, turnStep({ keys: next }, step, turn)));
}

/** The result of an operation made on the frame view of `ctx.index` (`frameView(view, ctx.index, o)`, found again
 *  here, the same measure given) settled into the level `view` (see the head comment): a level where nothing evolves
 *  takes it as it is; refused (`steps`) when a step would be put on an evolution that has 8 already (several layers:
 *  one refusal refuses the whole edit). */
export function settleFrameEdit(
  view: DrawDocument,
  result: DrawDocument,
  ctx: FrameEdit,
  o: MotionOptions = {},
): OpResult {
  if (!evolves(view)) return { ok: true, doc: result };
  const frame = frameView(view, ctx.index, o);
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
      if (s === 'full') return { ok: false, refusal: { kind: 'steps', limit: MAX_KEYS } };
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
