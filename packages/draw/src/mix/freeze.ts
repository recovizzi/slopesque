// « Figer en images » (add-draw-motion design.md § 8, default choice 8; spec « Composition : mixer et figer »): a
// composition becomes an animated layer to paint on frame by frame — the same mechanism as a baked mix, with one
// input rendered in the composition's OWN plane: one picture per distinct inner picture it shows (inner frames that
// draw the same share one), its cells keyed by the PARENT's frames. Only its inner frames are baked: it keeps its
// transform, opacity, mask, effects, span and evolution, its local origin moved to the box's centre (`shiftOrigin`).
// An evolution that turns or scales its plane gets a box centred on its origin instead: a moved origin would follow
// it on the steps only, not between them. In a still level it becomes an image of its first frame. It never reopens
// as a composition.
import type { TextMeasure } from '../geometry/bounds.js';
import { applyLinear, layerMatrix } from '../geometry/matrix.js';
import { compFrameAt } from '../anim/comp-time.js';
import { passageTravel } from '../anim/rotation.js';
import { levelRecipe } from '../anim/recipe.js';
import { pruneStamps } from '../anim/reshape.js';
import type { RenderJob } from '../anim/render-job.js';
import { baseOf } from '../layers.js';
import { compView } from '../levels/lens.js';
import { layerById, updateLayer } from '../layer-update.js';
import type { EditorProfile } from '../profile.js';
import { withPictures, type RenderedAsset } from '../rendered.js';
import type {
  CompLayer,
  DrawDocument,
  Id,
  Layer,
  LayerBase,
  MaskStroke,
  Motion,
  Pt,
  Rect,
  Transform,
} from '../types.js';
import { bakedCells, groupFrames, picturesFit } from './bake.js';
import type { Refused } from './sources.js';
import { pixelBox, stepsBox } from './box.js';

/** A composition to freeze: its id, and what to render (in its plane: canvas pixels). `still`: in a still level (one
 *  group, no frame: its first frame). */
export interface FreezePlan extends RenderJob {
  kind: 'freeze';
  comp: Id;
  still: boolean;
}

/** The plan of freezing the composition `id` of a level (`view`). Refused: not a composition, locked, a profile
 *  without pictures, nothing drawn. */
export function planFreeze(
  view: DrawDocument,
  id: Id,
  profile: EditorProfile,
  o: { measure?: TextMeasure } = {},
): FreezePlan | Refused {
  const comp = layerById(view, id);
  if (comp?.kind !== 'comp') return { kind: 'refused', reason: 'few' };
  if (comp.locked) return { kind: 'refused', reason: 'locked' };
  if (!profile.mix.raster) return { kind: 'refused', reason: 'disabled' };
  const inner = compView(view, comp);
  if (!view.timeline) {
    const recipe = levelRecipe(inner, 0, o);
    const r = stepsBox(recipe.steps, view.canvas, undefined, o.measure);
    if (!r) return { kind: 'refused', reason: 'empty' };
    return { kind: 'freeze', comp: id, still: true, box: pixelBox(r), groups: [{ frames: [], recipe }] };
  }
  const job = groupFrames(view, (_, i) => levelRecipe(inner, compFrameAt(view, comp, i), o), o.measure);
  if (!job) return { kind: 'refused', reason: 'empty' };
  const box = comp.motion && !planeKept(comp.motion) ? aroundOrigin(job.box, view.canvas) : job.box;
  return { kind: 'freeze', comp: id, still: false, ...job, box };
}

/** Does the evolution keep its plane's rotation, scale and flips on every frame (only moving it)? */
function planeKept(m: Motion): boolean {
  const a = m.keys[0].pose.t;
  return m.keys.every(({ pose: { t } }, k) => {
    const same = t.rotation === a.rotation && t.scaleX === a.scaleX && t.scaleY === a.scaleY;
    return same && t.flipX === a.flipX && t.flipY === a.flipY && passageTravel(m.keys, k) === 0;
  });
}

/** The smallest box of whole pixels holding `box` and centred on the plane's origin (the canvas's centre). */
function aroundOrigin(box: Rect, canvas: DrawDocument['canvas']): Rect {
  const x = Math.floor(Math.min(box.x, canvas.width - box.x - box.w));
  const y = Math.floor(Math.min(box.y, canvas.height - box.y - box.h));
  return { x, y, w: canvas.width - 2 * x, h: canvas.height - 2 * y };
}

const shiftT = (t: Transform, d: Pt): Transform => {
  const v = applyLinear(layerMatrix(t), d);
  return { ...t, x: t.x + v.x, y: t.y + v.y };
};

/** A layer's local origin moved by `d` (local pixels) without moving anything on its level: its transform and every
 *  step's moved through its matrix, its mask moved back. */
export function shiftOrigin<L extends Pick<Layer, 't' | 'mask' | 'motion'>>(l: L, d: Pt): L {
  if (!d.x && !d.y) return l;
  const mask = l.mask.map((m): MaskStroke => ({ ...m, pts: m.pts.map((v, i) => v - (i % 2 ? d.y : d.x)) }));
  const motion: Motion | null = l.motion && {
    keys: l.motion.keys.map(k => ({ ...k, pose: { ...k.pose, t: shiftT(k.pose.t, d) } })),
  };
  return { ...l, t: shiftT(l.t, d), mask, motion };
}

/** The composition's own fields, its local origin at the box's centre, the steps of its evolution as `kind`'s. */
function frozenBase(c: CompLayer, plan: FreezePlan, canvas: DrawDocument['canvas'], kind: 'frames' | 'image') {
  const { box } = plan;
  const d = { x: box.x + box.w / 2 - canvas.width / 2, y: box.y + box.h / 2 - canvas.height / 2 };
  const kept: LayerBase = { ...baseOf(c), locked: false };
  const shifted = shiftOrigin(kept, d);
  const keys = shifted.motion?.keys.map(k => ({ ...k, pose: { kind, t: k.pose.t, opacity: k.pose.opacity } }));
  return { ...shifted, motion: keys ? { keys } : null };
}

/** A freeze applied: the composition (same id, name, place) becomes an animated layer `box.w` × `box.h`, one
 *  flattened cell per distinct inner picture, keyed by the parent's frames (in a still level: an image of its first
 *  frame, scaled to the box). Its stamps go when no cell uses them any more. Pictures that do not fit, or a
 *  composition gone or locked since: nothing changes. */
export function applyFreeze(view: DrawDocument, plan: FreezePlan, pictures: readonly RenderedAsset[]): DrawDocument {
  const c = layerById(view, plan.comp);
  if (c?.kind !== 'comp' || c.locked || !picturesFit(plan, pictures)) return view;
  const { box } = plan;
  let layer: Layer;
  if (plan.still) {
    const { meta, id: asset } = pictures[0];
    const base = frozenBase(c, plan, view.canvas, 'image');
    const t = { ...base.t, scaleX: (base.t.scaleX * box.w) / meta.w, scaleY: (base.t.scaleY * box.h) / meta.h };
    layer = { ...base, t, kind: 'image', asset, w: meta.w, h: meta.h, crop: null };
  } else {
    const base = frozenBase(c, plan, view.canvas, 'frames');
    layer = { ...base, kind: 'frames', w: box.w, h: box.h, source: null, cells: bakedCells(plan, pictures) };
  }
  return pruneStamps(updateLayer(withPictures(view, pictures), c.id, () => layer));
}
