// Test helpers of the animation (excluded from the build): animated documents to start from.
import { emptyDocument } from '../document.js';
import { makeText } from '../layers.js';
import { FULL_PROFILE } from '../profile.js';
import { plus } from '../test-support.js';
import type { DrawDocument, FramesLayer, Id } from '../types.js';
import { addFrame } from './frames.js';

/** An animation from scratch (square, 800 × 800) of `n` blank frames of 100 ms and its « Animation » layer. */
export function animated(n: number): DrawDocument {
  let d = emptyDocument({ format: 'square', background: null, animated: true }, FULL_PROFILE);
  for (let i = 1; i < n; i++) {
    const r = addFrame(d, d.timeline!.frames[i - 1].id, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    d = r.doc;
  }
  return d;
}

/** The frame ids. */
export const ids = (d: DrawDocument): Id[] => d.timeline?.frames.map(f => f.id) ?? [];

/** The first animated layer. */
export function framesLayer(d: DrawDocument): FramesLayer {
  const l = d.layers.find(x => x.kind === 'frames');
  if (l?.kind !== 'frames') throw new Error('no frames layer');
  return l;
}

/** The document with a text « LOL » on top, at (x, y). */
export const withText = (d: DrawDocument, x = 400, y = 400) =>
  plus(d, makeText(d, { text: 'LOL', font: 'inter', size: 40, weight: 700, italic: false, align: 'center' }, { x, y }));
