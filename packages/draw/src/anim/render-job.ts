// What the model asks the web to render, in one shape for every picture made in two times (design.md § 9; add-draw-
// motion design.md § 8): a box and groups of frames showing the same picture, each with its recipe. The web draws each
// group's recipe in the box (one picture per group, in order), the model takes the pictures — a baked mix
// (mix/bake.ts), a frozen composition (mix/freeze.ts), a composition mixed into an animation's cells
// (mix/comp-into-frames.ts), and a cell alone (`cellRender`: flattened at `FLATTEN_AT` stamps, or the picture a
// layer keeps when its animation becomes still, anim/cell-job.ts).
import type { Cell, DrawDocument, Frame, FramesLayer, Id, Rect } from '../types.js';
import { cellRecipe, type FrameRecipe } from './recipe.js';

/** Frames of a level that show the same picture, and the recipe to render it (its first frame's). */
export interface RenderGroup {
  frames: Id[];
  recipe: FrameRecipe;
}

/** What the web renders: each group's recipe drawn in `box` (pixels of the recipe's plane: a whole width and height),
 *  one picture of `box.w` × `box.h` per group, in the groups' order. */
export interface RenderJob {
  box: Rect;
  groups: RenderGroup[];
}

/** A cell alone as a picture of its own content: its base, then its stamps, at its layer's w × h (whole pixels)
 *  centred on the layer's origin — one group, the frame showing it, whose one step is the layer unplaced (unturned at
 *  its origin, opaque, without mask, effects, span or evolution) holding only that cell on that frame. */
export function cellRender(doc: DrawDocument, layer: FramesLayer, frame: Frame, cell: Cell): RenderJob {
  const w = Math.max(1, Math.round(layer.w));
  const h = Math.max(1, Math.round(layer.h));
  const bare: FramesLayer = {
    ...layer,
    hidden: false,
    opacity: 1,
    t: { ...layer.t, x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, flipX: false, flipY: false },
    mask: [],
    effects: [],
    span: null,
    motion: null,
    cells: { [frame.id]: cell },
  };
  const recipe: FrameRecipe = { frame, index: 0, steps: [{ kind: 'cell', ...cellRecipe(doc, bare, cell) }] };
  return { box: { x: -w / 2, y: -h / 2, w, h }, groups: [{ frames: [frame.id], recipe }] };
}
