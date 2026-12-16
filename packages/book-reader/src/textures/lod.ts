// The levels of detail of the textures (spec § 4.10, T-090…T-093), pure: which texture is on the GPU, and in which
// definition, for the spread shown. Every texture exists in 512 px (decoded at the start, kept off the GPU when far);
// the spread shown is in full definition, then the book's dressing — its covers (their wrap shows inside the boards at
// every spread), its spine, its endpapers — kept in full for the book's life, each when it fits beside the largest
// spread (the same choice at every position: never released, never sent again), then the neighbours (±1), then the
// small ones nearest first; all within the budget of GPU memory (a texture and its mipmaps: 4/3 of its pixels × 4
// bytes). The rest is released. A stapled book has no spine: its dressing is its two covers (leaves seen closed, and
// while they turn) and their insides (the first and the last spreads), kept the same way.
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
  if (v.closed) return [pageKey(coverFrontSlot), pageKey(coverBackSlot(d)), ...spineOf(d)];
  const keys: TextureKey[] = [];
  keys.push(v.left === null ? 'endpaper-front' : pageKey(v.left));
  keys.push(v.right === null ? 'endpaper-back' : pageKey(v.right));
  return keys;
}

/** The spine's texture: none for a stapled book. */
const spineOf = (d: BookDims): TextureKey[] => (d.spined ? ['spine'] : []);

/** The book's dressing, in the order it is kept: its covers, its spine, its endpapers (a soft cover's insides). */
export const dressing = (d: BookDims): TextureKey[] => [
  pageKey(coverFrontSlot),
  pageKey(coverBackSlot(d)),
  ...spineOf(d),
  'endpaper-front',
  'endpaper-back',
];

/** The dressing kept in full for the book's life: each piece that fits, with those before it, beside the largest
 *  spread in full. */
export function keptDressing(
  d: BookDims,
  budgetBytes: number,
  bytesOf: (key: TextureKey, level: Level) => number,
): TextureKey[] {
  const spreads = Array.from({ length: d.leaves + 1 }, (_, p) => texturesOf(d, p));
  let used = Math.max(...spreads.map(keys => keys.reduce((n, k) => n + bytesOf(k, 'full'), 0)));
  const kept: TextureKey[] = [];
  for (const k of dressing(d)) {
    const cost = bytesOf(k, 'full');
    if (used + cost > budgetBytes) continue;
    kept.push(k);
    used += cost;
  }
  return kept;
}

/** Every texture of the book. */
export function allTextures(d: BookDims): TextureKey[] {
  const pages = Array.from({ length: 2 * d.sheets + 2 }, (_, i) => pageKey(i));
  return [...pages, ...spineOf(d), 'endpaper-front', 'endpaper-back'];
}

/** The plan for a position (and the leaves turning toward the next ones): each texture's level on the GPU. `kept`:
 *  the dressing kept in full (`keptDressing`, the same for every position). */
export function lodPlan(
  d: BookDims,
  position: number,
  budgetBytes: number,
  bytesOf: (key: TextureKey, level: Level) => number,
  kept: readonly TextureKey[] = keptDressing(d, budgetBytes, bytesOf),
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
  // the spread shown first: its small textures, so that it always shows, then its full ones; the dressing kept; the
  // neighbours' full ones
  for (const k of texturesOf(d, position)) put(k, 'low');
  for (const k of texturesOf(d, position)) put(k, 'full');
  for (const k of kept) put(k, 'full');
  for (const p of near) for (const k of texturesOf(d, p)) put(k, 'full');
  for (const k of spineOf(d)) put(k, 'full');
  // the small ones, by distance
  for (let r = 0; r <= d.leaves; r++)
    for (const p of [position - r, position + r])
      if (p >= 0 && p <= d.leaves) for (const k of texturesOf(d, p)) put(k, 'low');
  return plan;
}
