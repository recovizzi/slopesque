// The rules the 3D reader shares with the model, without zod (`@slopesque/book/reader-rules`: the reader's bundle
// carries no schema): the hard cover's binding, the preset a book is shown with, the side of a page's small texture.
import type { Binding } from './schema/format.js';
import type { RenderOverrides, RenderPreset } from './schema/preset.js';

export const HARDCOVER: Binding = { kind: 'hardcover' };

/** The preset a book is shown with: `base` (the reader's default), its groups replaced by the overrides' ones (the
 *  author changes a group whole). */
export function resolvePreset(base: RenderPreset, overrides: RenderOverrides | null): RenderPreset {
  return { ...structuredClone(base), ...(overrides ? structuredClone(overrides) : {}) };
}

/** The long side of a page's small texture (T-092: every page exists in 512 px). */
export const LOW_SIDE = 512;

/** The size of the small texture of a picture of this size (never larger than the picture). */
export function lowSize(full: { w: number; h: number }): { w: number; h: number } {
  const k = Math.min(1, LOW_SIDE / Math.max(full.w, full.h));
  return { w: Math.max(1, Math.round(full.w * k)), h: Math.max(1, Math.round(full.h * k)) };
}
