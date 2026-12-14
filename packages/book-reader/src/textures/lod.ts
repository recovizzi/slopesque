// The levels of detail of the textures (spec § 4.10, T-090…T-093), pure: which texture is on the GPU, and in which
// definition, for the spread shown. Every texture exists in 512 px (decoded at the start, kept off the GPU when far);
// the spread shown and its neighbours (±1) are in full definition; then the small ones nearest first; all within the
// budget of GPU memory (a texture and its mipmaps: 4/3 of its pixels × 4 bytes). The rest is released.
import { coverBackSlot, coverFrontSlot, spreadView, type BookDims } from '../book/layout.js';

export type Level = 'low' | 'full';

/** A texture of the book: a page or a cover's surface (`p<slot>`), the spine, an endpaper. */
export type TextureKey = `p${number}` | 'spine' | 'endpaper-front' | 'endpaper-back';

export const pageKey = (slot: number): TextureKey => `p${slot}`;

/** Bytes on the GPU for a texture of this size, its mipmaps included. */
export const gpuBytes = (w: number, h: number): number => Math.ceil((w * h * 4 * 4) / 3);

/** The textures a position shows: its pages, its endpapers, the cover it is closed on (and the other, if turned). */
export function texturesOf(d: BookDims, position: number): TextureKey[] {
  const v = spreadView(d, position);
  if (v.closed) return [pageKey(coverFrontSlot), pageKey(coverBackSlot(d)), 'spine'];
  const keys: TextureKey[] = [];
  keys.push(v.left === null ? 'endpaper-front' : pageKey(v.left));
  keys.push(v.right === null ? 'endpaper-back' : pageKey(v.right));
  return keys;
}

/** Every texture of the book. */
export function allTextures(d: BookDims): TextureKey[] {
  const pages = Array.from({ length: 2 * d.sheets + 2 }, (_, i) => pageKey(i));
  return [...pages, 'spine', 'endpaper-front', 'endpaper-back'];
}

/** The plan for a position (and the leaves turning toward the next ones): each texture's level on the GPU. */
export function lodPlan(
  d: BookDims,
  position: number,
  budgetBytes: number,
  bytesOf: (key: TextureKey, level: Level) => number,
): Map<TextureKey, Level> {
  const plan = new Map<TextureKey, Level>();
  let used = 0;
  const put = (key: TextureKey, level: Level) => {
    const was = plan.get(key);
    if (was === 'full' || was === level) return true;
    const cost = bytesOf(key, level) - (was ? bytesOf(key, was) : 0);
    if (used + cost > budgetBytes) return false;
    plan.set(key, level);
    used += cost;
    return true;
  };
  const near = [position, position + 1, position - 1].filter(p => p >= 0 && p <= d.leaves);
  // the spread shown first: its small textures, so that it always shows; then the full ones, nearest first
  for (const k of texturesOf(d, position)) put(k, 'low');
  for (const p of near) for (const k of texturesOf(d, p)) put(k, 'full');
  put('spine', 'full');
  // the small ones, by distance
  for (let r = 0; r <= d.leaves; r++)
    for (const p of [position - r, position + r])
      if (p >= 0 && p <= d.leaves) for (const k of texturesOf(d, p)) put(k, 'low');
  return plan;
}
