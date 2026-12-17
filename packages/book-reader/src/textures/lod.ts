// The levels of detail of the textures (spec § 4.10, T-090…T-093), pure: which texture is on the GPU, and in which
// definition, for the spread shown. Every texture exists in 512 px (decoded at the start, kept off the GPU when far).
// In full definition, first what can come into view within one turn (R4-02): the spread shown and the two next to it,
// with what each of them shows of the book's dressing (a hard cover's covers: their wrap shows inside the boards at
// every open spread) — so that turning a page, or coming back to the one just left, a garde, a first or a last page,
// never shows a picture loading. Then the book's dressing — its covers, its spine, its endpapers — kept in full for
// the book's life where it fits beside that (the same choice at every position: never released, never sent again);
// then the small ones, nearest first; all within the budget of GPU memory (a texture and its mipmaps: 4/3 of its
// pixels × 4 bytes). When the budget cannot hold what one turn can show at the pictures' own definition (the panel's
// 128 MB, HD pictures), the full pictures are decoded smaller, all by the same share (`fullScale`), rather than one of
// them loading in view. A stapled book has no spine: its dressing is its two covers (leaves seen closed, and while
// they turn) and their insides (the first and the last spreads).
import type { PictureSize } from '../book/source.js';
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

/** What a position shows of the book: its textures, and a hard cover's covers when it lies open (their wrap). */
export function seenAt(d: BookDims, position: number): TextureKey[] {
  const keys = texturesOf(d, position);
  return d.soft || spreadView(d, position).closed
    ? keys
    : [...keys, pageKey(coverFrontSlot), pageKey(coverBackSlot(d))];
}

/** What can come into view within one turn of a position: what it shows, then what the spread before it and the one
 *  after show (the one just left: the way back first). */
export function withinTurn(d: BookDims, position: number): TextureKey[] {
  const near = [position, position - 1, position + 1].filter(p => p >= 0 && p <= d.leaves);
  return [...new Set(near.flatMap(p => seenAt(d, p)))];
}

type Bytes = (key: TextureKey, level: Level) => number;

const sum = (keys: Iterable<TextureKey>, bytesOf: Bytes, level: Level = 'full') =>
  [...keys].reduce((n, k) => n + bytesOf(k, level), 0);

const positions = (d: BookDims) => Array.from({ length: d.leaves + 1 }, (_, p) => p);

/** The room kept for the small textures of the spreads two turns away (a quick double turn shows them, not a
 *  placeholder). */
const lowReserve = (d: BookDims, bytesOf: Bytes): number =>
  Math.max(
    ...positions(d).map(p => {
      const far = [p - 2, p + 2].filter(q => q >= 0 && q <= d.leaves);
      return sum(new Set(far.flatMap(q => texturesOf(d, q))), bytesOf, 'low');
    }),
  );

/** The most memory what one turn can show takes, at any position (with `extra` kept in full beside it). */
const workingSet = (d: BookDims, bytesOf: Bytes, extra: readonly TextureKey[] = []): number =>
  Math.max(...positions(d).map(p => sum(new Set([...withinTurn(d, p), ...extra]), bytesOf)));

/** A size scaled by `k` (whole pixels). */
export const scaledSize = (s: PictureSize, k: number): PictureSize =>
  k >= 1 ? s : { w: Math.max(1, Math.round(s.w * k)), h: Math.max(1, Math.round(s.h * k)) };

/** The share of their own definition the full pictures are decoded at: 1 when what one turn can show fits the budget
 *  beside the small textures two turns away, less otherwise (the same for every picture, chosen once). */
export function fullScale(
  d: BookDims,
  budgetBytes: number,
  sizeOf: (key: TextureKey, level: Level) => PictureSize | null,
): number {
  const bytesAt =
    (k: number): Bytes =>
    (key, level) => {
      const s = sizeOf(key, level);
      return s ? (level === 'full' ? gpuBytes(scaledSize(s, k).w, scaledSize(s, k).h) : gpuBytes(s.w, s.h)) : 0;
    };
  const room = budgetBytes - lowReserve(d, bytesAt(1));
  const need = workingSet(d, bytesAt(1));
  if (need <= room) return 1;
  let k = Math.sqrt(Math.max(0, room) / need);
  while (k > 0.05 && workingSet(d, bytesAt(k)) > room) k *= 0.98;
  return k;
}

/** The dressing kept in full for the book's life: each piece that fits, with those before it, beside what one turn
 *  can show at any position (and the small textures two turns away). */
export function keptDressing(d: BookDims, budgetBytes: number, bytesOf: Bytes): TextureKey[] {
  const room = budgetBytes - lowReserve(d, bytesOf);
  const kept: TextureKey[] = [];
  for (const k of dressing(d)) if (workingSet(d, bytesOf, [...kept, k]) <= room) kept.push(k);
  return kept;
}

/** Every texture of the book. */
export function allTextures(d: BookDims): TextureKey[] {
  const pages = Array.from({ length: 2 * d.sheets + 2 }, (_, i) => pageKey(i));
  return [...pages, ...spineOf(d), 'endpaper-front', 'endpaper-back'];
}

/** The plan for a position: each texture's level on the GPU. `kept`: the dressing kept in full (`keptDressing`, the
 *  same for every position). */
export function lodPlan(
  d: BookDims,
  position: number,
  budgetBytes: number,
  bytesOf: Bytes,
  kept: readonly TextureKey[] = keptDressing(d, budgetBytes, bytesOf),
): Map<TextureKey, Level> {
  const plan = new Map<TextureKey, Level>();
  let used = 0;
  const put = (key: TextureKey, level: Level) => {
    const was = plan.get(key);
    if (was === 'full' || was === level) return;
    const cost = bytesOf(key, level) - (was ? bytesOf(key, was) : 0);
    if (used + cost > budgetBytes) return;
    plan.set(key, level);
    used += cost;
  };
  // the spread shown first: its small textures, so that it always shows; then in full what one turn can show; the
  // dressing kept; the small ones, by distance
  for (const k of texturesOf(d, position)) put(k, 'low');
  for (const k of withinTurn(d, position)) put(k, 'full');
  for (const k of kept) put(k, 'full');
  for (let r = 0; r <= d.leaves; r++)
    for (const p of [position - r, position + r])
      if (p >= 0 && p <= d.leaves) for (const k of texturesOf(d, p)) put(k, 'low');
  return plan;
}
