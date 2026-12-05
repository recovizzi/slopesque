// The brush and the eraser on an animated layer (spec draw-app « Animation : la frise »: « Le pinceau et la gomme sur
// le calque animé MUST agir sur les images de la portée »): the tools keep their own gestures and call this at the
// release; when their layer is an animated one, the stroke — an ink element on the canvas' plane — is stamped on the
// strip's scope (the model's `stampFrames`: `over` for the brush, `erase` for the eraser), one step, the layer
// chosen. Otherwise nothing happens here and the tool goes on (an ink stroke, a mask stroke).
import {
  addedStamps,
  BLACK,
  INK_DEFAULTS,
  layerById,
  makeInk,
  newId,
  stampFrames,
  transformAt,
  type Id,
  type InkStroke,
  type Layer,
} from '@slopesque/draw';
import type { ToolContext } from '../tools/types';

/** One stroke as an ink element on the canvas' plane (what a stamp keeps). */
export function strokeElement(ctx: ToolContext<object>, stroke: Omit<InkStroke, 'id'>): Layer {
  const ink = makeInk(ctx.doc(), transformAt(0, 0));
  return { ...ink, strokes: [{ id: newId(), ...stroke }] };
}

/** The eraser's stroke as an ink one (its hardness has no ink equivalent: a full edge). */
export const eraseStroke = (pts: number[], size: number): Omit<InkStroke, 'id'> => ({
  pts,
  size,
  colour: BLACK, // opaque: its mode takes the pixels away where it passes
  smoothing: INK_DEFAULTS.smoothing,
  thinning: 0,
});

/** True when `layer` is an animated layer: the stroke was stamped on the strip's scope (or nothing, locked), and offered
 * again on the other frames (« Aussi sur »). */
export function stampOnFrames(
  ctx: ToolContext<object>,
  layer: Id | null,
  stroke: Omit<InkStroke, 'id'>,
  mode: 'over' | 'erase',
): boolean {
  const doc = ctx.doc();
  const target = layer ? layerById(doc, layer) : undefined;
  if (target?.kind !== 'frames') return false;
  const frames = ctx.frames();
  const next = stampFrames(doc, target.id, frames, strokeElement(ctx, stroke), mode);
  const added = addedStamps(doc, next).find(a => a.layer === target.id);
  if (ctx.apply(next, { select: [target.id] }) && added) ctx.remember({ kind: 'stamp', ...added, frames });
  return true;
}
