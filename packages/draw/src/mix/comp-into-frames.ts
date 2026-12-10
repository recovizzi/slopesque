// « Mixer dans l'animation » of a composition (add-draw-motion design.md § 8, default choice 7; spec « Animation :
// plages et mixage dans les images »): the chosen frames' cells of an animated layer FLATTENED with the composition's
// picture of each frame, over or under them as the list orders them — in two times, like the flattening of a cell:
// the model says what to render (each group of frames showing the same cell and the same composition picture, and
// its recipe in the animated layer's local plane: the cell, then or before it the composition placed in that
// plane), the web renders it at the layer's w × h, the model makes each picture the base of those cells and takes
// the composition out of the list.
import { mixTarget, intoLayerPlane } from '../anim/cells.js';
import { compFrameAt } from '../anim/comp-time.js';
import { layerAt } from '../anim/motion.js';
import { cellRecipe, levelRecipe, type RecipeStep } from '../anim/recipe.js';
import { pruneStamps } from '../anim/reshape.js';
import type { RenderGroup, RenderJob } from '../anim/render-job.js';
import { frameIndex, framesOf, orderedFrames } from '../anim/timeline.js';
import { transformAt } from '../geometry/matrix.js';
import { compView } from '../levels/lens.js';
import { layerById, updateLayer } from '../layer-update.js';
import { objectRefs } from '../refs.js';
import { withPictures, type RenderedAsset } from '../rendered.js';
import type { Cell, CompLayer, DrawDocument, FramesLayer, Id, StampMode } from '../types.js';
import { bakedCells, cellKey, picturesFit } from './bake.js';

/** A composition to flatten into an animated layer's cells: what to render (in that layer's local plane, its box
 *  the layer's w × h centred on its origin) for the chosen frames. */
export interface CompIntoFramesPlan extends RenderJob {
  kind: 'flatten';
  comp: Id;
  target: Id;
  mode: Exclude<StampMode, 'erase'>;
}

/** The plan of mixing the composition `id` of a level into the frames `ids` of an animated layer (`into`, else the
 *  nearest below it, else above). null: not a composition, no frame, no unlocked animated layer. */
export function planCompIntoFrames(
  view: DrawDocument,
  id: Id,
  ids: readonly Id[],
  into?: Id,
): CompIntoFramesPlan | null {
  const index = view.layers.findIndex(l => l.id === id);
  const comp = view.layers[index];
  const sel = orderedFrames(view, ids);
  if (comp?.kind !== 'comp' || !sel.length) return null;
  const target = mixTarget(view, index, into);
  if (!target || target.locked) return null;
  const mode = index > view.layers.indexOf(target) ? 'over' : 'under';
  const ref = objectRefs();
  const groups = new Map<string, RenderGroup>();
  const inner = compView(view, comp);
  for (const f of sel) {
    const i = frameIndex(view, f);
    const at = layerAt(view, target, i);
    const plane = at.kind === 'frames' ? at : target;
    const state = layerAt(view, comp, i);
    const shown = state.kind === 'comp' ? state : comp;
    const innerRecipe = levelRecipe(inner, compFrameAt(view, comp, i));
    const cell: Cell = target.cells[f] ?? { base: { from: 'blank' }, stamps: [] };
    const key = [ref(plane), cellKey(cell), ref(shown), ref(innerRecipe)].join('|');
    const g = groups.get(key);
    if (g) {
      g.frames.push(f);
      continue;
    }
    const drawn: FramesLayer = { ...plane, t: transformAt(0, 0), opacity: 1, mask: [], effects: [], motion: null };
    const cellStep: RecipeStep = { kind: 'cell', ...cellRecipe(view, drawn, cell) };
    const placed: CompLayer = { ...shown, t: intoLayerPlane(shown, plane).t, span: null, motion: null };
    const compStep: RecipeStep = { kind: 'comp', layer: placed, inner: innerRecipe };
    const steps = mode === 'over' ? [cellStep, compStep] : [compStep, cellStep];
    groups.set(key, { frames: [f], recipe: { frame: framesOf(view)[i], index: i, steps } });
  }
  const box = { x: -target.w / 2, y: -target.h / 2, w: target.w, h: target.h };
  return { kind: 'flatten', comp: id, target: target.id, mode, box, groups: [...groups.values()] };
}

/** The plan applied: each group's picture the base of its frames' cells (their stamps gone, one cell shared by the
 *  group), the composition out of the list, the stamps no cell uses any more gone. Pictures that do not fit, the
 *  composition or the layer gone (or locked) since: nothing changes. */
export function applyCompIntoFrames(
  view: DrawDocument,
  plan: CompIntoFramesPlan,
  pictures: readonly RenderedAsset[],
): DrawDocument {
  const target = layerById(view, plan.target);
  if (target?.kind !== 'frames' || target.locked || !layerById(view, plan.comp)) return view;
  if (!picturesFit(plan, pictures)) return view;
  const cells = { ...target.cells, ...bakedCells(plan, pictures) };
  const next = updateLayer(withPictures(view, pictures), target.id, () => ({ ...target, cells }));
  return pruneStamps({ ...next, layers: next.layers.filter(l => l.id !== plan.comp) });
}
