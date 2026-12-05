// Mixing what varies in time (add-draw-motion design.md § 8, decision 2; spec « Composition : mixer et figer »): when
// a chosen layer varies in time at its level — a composition in an animated level, an evolving layer, an animated
// layer —, « Mixer » BAKES the sources into ONE animated layer, frame by frame on the level's timeline. In two
// times, like the flattening of a cell (anim/cells.ts): the model says what to render (`planBake`: the box, the
// groups of frames showing the same picture and the recipe of each — the sources' steps only), the web renders each
// group's recipe in the box (one picture per group, `RenderJob`), the model takes them (`applyBake`). The result
// never reopens as a composition; it frees places (the layer count goes down); an Undo gives the layers back.
import type { TextMeasure } from '../geometry/bounds.js';
import { makeFrames } from '../layers.js';
import { levelRecipe, type FrameRecipe, type RecipeStep } from '../anim/recipe.js';
import { pruneStamps } from '../anim/reshape.js';
import type { RenderedAsset } from '../anim/still.js';
import { spanIndices } from '../anim/timeline.js';
import { replaceLayers } from '../ops/common.js';
import { objectRefs } from '../refs.js';
import type { EditorProfile } from '../profile.js';
import type { Cell, DrawDocument, FrameSpan, Id, Layer, Rect } from '../types.js';
import { pixelBox, stepsBox } from './box.js';
import type { MixReason } from './plan.js';

/** Frames of a level that show the same picture, and the recipe to render it (its first frame's). */
export interface BakeGroup {
  frames: Id[];
  recipe: FrameRecipe;
}

/** What the web renders for a bake: each group's recipe drawn in `box` (integer pixels of the recipe's plane), one
 *  picture of `box.w` × `box.h` per group, in the groups' order. */
export interface RenderJob {
  box: Rect;
  groups: BakeGroup[];
}

/** A baked mix: the sources (shown, bottom first), what to render, the result's span (the hull of the sources'
 *  spans; null: one of them is on every frame), its name and place (the top source's). */
export interface BakePlan extends RenderJob {
  kind: 'bake';
  sources: Id[];
  span: FrameSpan | null;
  name: string;
}

export type Refused = { kind: 'refused'; reason: MixReason };

/** A key per picture a cell draws (its base and its stamps: linked or not, alike cells draw the same). */
export function cellKey(c: Cell): string {
  const base = c.base.from === 'flat' ? c.base.asset : c.base.from === 'source' ? c.base.index : '';
  return `${c.base.from}${base}.${c.stamps.join(',')}`;
}

/** A key per picture a step draws: the same objects (the memos of `layerAt` and of the recipes) draw the same. */
function stepKeys() {
  const ref = objectRefs();
  const key = (s: RecipeStep): string => {
    if (s.kind === 'comp') return `c${ref(s.layer)}.${ref(s.inner)}`;
    if (s.kind === 'layer') return `l${ref(s.layer)}.${s.reveal?.graphemes ?? ''}`;
    return `f${ref(s.layer)}.${cellKey({ base: s.base, stamps: s.stamps.map(x => x.id) })}`;
  };
  return (steps: readonly RecipeStep[]) => steps.map(key).join('|');
}

/** The frames of a level grouped by the picture `pick` takes from each frame's recipe (a frame where it takes
 *  nothing: no group), and the box of them all (null: nothing drawn). */
export function groupFrames(
  view: DrawDocument,
  pick: (recipe: FrameRecipe, index: number) => FrameRecipe | null,
  measure?: TextMeasure,
): RenderJob | null {
  const keyOf = stepKeys();
  const groups = new Map<string, BakeGroup>();
  (view.timeline?.frames ?? []).forEach((f, i) => {
    const recipe = pick(levelRecipe(view, i, { measure }), i);
    if (!recipe?.steps.length) return;
    const key = keyOf(recipe.steps);
    const g = groups.get(key);
    if (g) g.frames.push(f.id);
    else groups.set(key, { frames: [f.id], recipe });
  });
  const all = [...groups.values()];
  const r =
    all.length &&
    stepsBox(
      all.flatMap(g => g.recipe.steps),
      view.canvas,
      undefined,
      measure,
    );
  return r ? { box: pixelBox(r), groups: all } : null;
}

/** The hull of spans (null when one is on every frame; empty spans left out). */
function spanHull(view: DrawDocument, layers: readonly Layer[]): FrameSpan | null {
  const frames = view.timeline?.frames ?? [];
  let from = Infinity;
  let to = -1;
  for (const l of layers) {
    const s = spanIndices(view, l);
    if (s === 'all') return null;
    if (s === 'none') continue;
    from = Math.min(from, s.from);
    to = Math.max(to, s.to);
  }
  return to < 0 ? { empty: true } : { from: frames[from].id, to: frames[to].id };
}

/** The plan of baking the chosen layers shown of a level (`view`) into one animated layer (see the head comment).
 *  Their spans may differ. Refused: none shown, a locked one, a profile without pictures or animation, a still level,
 *  nothing drawn on any frame. */
export function planBake(
  view: DrawDocument,
  ids: readonly Id[],
  profile: EditorProfile,
  o: { measure?: TextMeasure } = {},
): BakePlan | Refused {
  const src = view.layers.filter(l => ids.includes(l.id) && !l.hidden);
  if (!src.length) return { kind: 'refused', reason: 'few' };
  if (src.some(l => l.locked)) return { kind: 'refused', reason: 'locked' };
  if (!profile.mix.raster || !profile.animation || !view.timeline) return { kind: 'refused', reason: 'disabled' };
  const chosen = new Set(src.map(l => l.id));
  const job = groupFrames(view, r => ({ ...r, steps: r.steps.filter(s => chosen.has(s.layer.id)) }), o.measure);
  if (!job) return { kind: 'refused', reason: 'empty' };
  const top = src[src.length - 1];
  return { kind: 'bake', ...job, sources: src.map(l => l.id), span: spanHull(view, src), name: top.name };
}

/** One flattened cell per group, shared by its frames (a frame of no group: no cell, transparent). */
export function bakedCells(job: RenderJob, pictures: readonly RenderedAsset[]): Record<Id, Cell> {
  const cells: Record<Id, Cell> = {};
  job.groups.forEach((g, k) => {
    const cell: Cell = { base: { from: 'flat', asset: pictures[k].id }, stamps: [] };
    for (const f of g.frames) cells[f] = cell;
  });
  return cells;
}

/** The pictures fit the job: one per group. */
export const picturesFit = (job: RenderJob, pictures: readonly RenderedAsset[]) =>
  pictures.length === job.groups.length && job.groups.length > 0;

/** The documents' assets with the pictures'. */
export const withPictures = (doc: DrawDocument, pictures: readonly RenderedAsset[]): DrawDocument => ({
  ...doc,
  assets: { ...doc.assets, ...Object.fromEntries(pictures.map(p => [p.id, p.meta])) },
});

/** A bake applied: an animated layer `box.w` × `box.h`, centred on the box, unturned, without a source, one
 *  flattened cell per group, the plan's span and name, where the topmost source was; the sources gone (their stamps
 *  with them when no cell uses them any more). Nothing moves: each frame shows what the sources showed. Pictures
 *  that do not fit the plan, or sources gone since: nothing changes (`id` null). */
export function applyBake(
  view: DrawDocument,
  plan: BakePlan,
  pictures: readonly RenderedAsset[],
): { doc: DrawDocument; id: Id | null } {
  const there = plan.sources.every(id => view.layers.some(l => l.id === id));
  if (!there || !picturesFit(plan, pictures)) return { doc: view, id: null };
  const { box } = plan;
  const cells = bakedCells(plan, pictures);
  const made = makeFrames(
    view,
    { w: box.w, h: box.h, source: null, cells },
    { x: box.x + box.w / 2, y: box.y + box.h / 2 },
  );
  const layer = { ...made, name: plan.name, span: plan.span };
  return { doc: pruneStamps(replaceLayers(withPictures(view, pictures), plan.sources, layer)), id: layer.id };
}
