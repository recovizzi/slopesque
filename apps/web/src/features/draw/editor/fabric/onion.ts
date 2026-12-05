// The onion skin (spec draw-app « Animation : la frise », design.md § 9): on an animated layer, the frame before the
// one shown (none before the first) drawn at 30 % under its cell, in the same object — so it follows the layer's
// place, mask and effects, and the off-screen renderer (exports, thumbnails), which never asks for it, never shows it.
import { Group } from 'fabric';
import type { FramesLayer, Id } from '@slopesque/draw';
import type { BuildContext, Built } from './build';
import { cellObject, type AnimContext } from './frames';

/** The onion skin's opacity. */
export const ONION_OPACITY = 0.3;

/** The frame before `frame` (null: the first, or none). */
function frameBefore(a: AnimContext, frame: Id | null): Id | null {
  const frames = a.doc.timeline?.frames ?? [];
  const i = frames.findIndex(f => f.id === frame);
  return i > 0 ? frames[i - 1]!.id : null;
}

/** The cell's object with the frame before under it, faded (as it is when there is none, or while either waits). */
export function withOnion(current: Built, l: FramesLayer, frame: Id | null, a: AnimContext, ctx: BuildContext): Built {
  const before = frameBefore(a, frame);
  if (!before || !l.cells[before] || current.pending) return current;
  const under = cellObject(l, before, a, ctx);
  if (under.pending) return { ...current, pending: under.pending };
  under.obj.set({ opacity: ONION_OPACITY });
  return { obj: new Group([under.obj, current.obj]), centre: { x: 0, y: 0 } };
}
