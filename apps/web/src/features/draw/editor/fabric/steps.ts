// A frame's recipe as Fabric objects (add-draw-motion design.md § 4, § 13): the model says what a frame of a level
// shows (`levelRecipe`: each layer at its state, an animated layer's cell, a composition with its own recipe at the
// frame it shows); each step becomes its layer's object, placed on its level's plane with its opacity and cache —
// a layer and a cell as build.ts builds them (the cell of the recipe's frame), a composition as its picture at the
// frame the step says (comps.ts). The off-screen renderer, a composition's picture and the rest of the project
// around a composition all draw through here: one path for every picture.
import type { FabricObject } from 'fabric';
import type { DrawDocument, FrameRecipe, RecipeStep } from '@slopesque/draw';
import { buildComp, buildLayer, type BuildContext, type Built } from './build';
import { effectCaching } from './effects';
import type { CellCache } from './frames';
import { place } from './place';

/** The context of a level's recipe: its view (its stamps, canvas, assets) and the recipe's frame (the cells'). */
export const recipeContext = (
  base: Pick<BuildContext, 'blobs' | 'images' | 'comps'>,
  view: DrawDocument,
  recipe: Pick<FrameRecipe, 'frame'>,
  cells: CellCache,
): BuildContext => ({ ...base, anim: { doc: view, frame: recipe.frame?.id ?? null, onion: false, cells } });

/** A step's object in its layer's local plane. */
export function stepBuilt(step: RecipeStep, ctx: BuildContext): Built {
  // an evolving text's `reveal` and a « Fondu »'s two texts: build.ts asks the model (`drawnOfShown`, drawn.ts)
  return step.kind === 'comp' ? buildComp(step.layer, ctx, step.inner) : buildLayer(step.layer, ctx);
}

/** A step's object placed on its level's plane, with its layer's opacity and cache. */
export function stepObject(step: RecipeStep, ctx: BuildContext): Built {
  const b = stepBuilt(step, ctx);
  place(b.obj, step.layer.t, b.centre);
  b.obj.set({ opacity: step.layer.opacity, objectCaching: effectCaching(step.layer) });
  return b;
}

/** Steps' objects, bottom first, and what they still wait for (a picture decoding, a font loading). */
export function stepObjects(steps: readonly RecipeStep[], ctx: BuildContext) {
  const built = steps.map(s => stepObject(s, ctx));
  return {
    objs: built.map((b): FabricObject => b.obj),
    pending: built.flatMap(b => (b.pending ? [b.pending] : [])),
  };
}
