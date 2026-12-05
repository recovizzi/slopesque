// The static bands of a frame (add-draw-motion design.md § 13): a frame's recipe cut into runs of steps — those that
// are the same from frame to frame (a layer drawn as it is in its level: neither evolving, nor an animated layer's
// cell, nor a composition) and the others. The renderer keeps the picture of a static run (a few, least recently
// used) and draws only the others again at each frame of an export. A step that reads what lies under it (a blurring
// zone, a glass effect) keeps the whole frame on one canvas.
import type { DrawDocument, RecipeStep } from '@slopesque/draw';

export interface Band {
  /** The same picture on every frame where these same layers are drawn. */
  still: boolean;
  steps: RecipeStep[];
}

/** The step draws what lies under it: it needs the canvas under it. */
const readsUnder = (s: RecipeStep) => s.layer.kind === 'zone' || s.layer.effects.some(e => e.kind === 'glass');

/** The step is drawn the same on every frame: its level's layer itself, nothing computed for that frame. */
const isStill = (view: DrawDocument, s: RecipeStep) =>
  s.kind === 'layer' && s.reveal === null && view.layers.includes(s.layer);

/** The runs of a frame's steps (bottom first); null when the frame must be drawn whole (a step reads under it, or
 *  nothing would be kept). */
export function bandsOf(view: DrawDocument, steps: readonly RecipeStep[]): Band[] | null {
  if (steps.some(readsUnder)) return null;
  const bands: Band[] = [];
  for (const s of steps) {
    const still = isStill(view, s);
    const last = bands.at(-1);
    if (last?.still === still) last.steps.push(s);
    else bands.push({ still, steps: [s] });
  }
  return bands.some(b => b.still) ? bands : null;
}

const refs = new WeakMap<object, number>();
let lastRef = 0;

/** A static band's key: its layers (the same objects: the same picture) and where it is drawn. */
export function bandKey(band: Band, where: string): string {
  const ids = band.steps.map(s => {
    let n = refs.get(s.layer);
    if (n === undefined) refs.set(s.layer, (n = ++lastRef));
    return n;
  });
  return `${ids.join(',')}|${where}`;
}
