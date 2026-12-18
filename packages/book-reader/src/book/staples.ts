// A stapled book's staples (« non relié », R2B-03), pure: where they sit along the fold and how much they show. The
// wire goes through the fold of every sheet: its crown lies on the outside of the fold (seen on the closed book's
// back), its two legs are bent flat inside, along the gutter of the centre spread (the middle of the book). Both are
// there all along (R4-01): never put in when a page lands nor taken away when one is held. The legs are hidden only by
// a leaf lying over them — one turning onto them sinks them into the paper in its last part (the leaf over them by
// then), one leaving them lets them rise in its first part —; the crowns ride the fold as it opens and closes.
import type { StaplesPreset } from '@slopesque/book';
import { smoothstep } from '../math.js';
import { bindingZ, type BookDims } from './layout.js';

/** The staples' heights along the fold (y, the page's middle at 0): the outer ones `inset` of the height from the head
 *  and the foot, the others evenly between; one alone sits in the middle. */
export function stapleHeights(H: number, p: Pick<StaplesPreset, 'count' | 'inset'>): number[] {
  const n = Math.max(0, Math.floor(p.count));
  if (n === 0) return [];
  if (n === 1) return [0];
  const from = -H / 2 + p.inset * H;
  const to = H / 2 - p.inset * H;
  return Array.from({ length: n }, (_, i) => from + ((to - from) * i) / (n - 1));
}

/** The centre spread: the position whose two pages are one folded sheet's, the staples' legs between them. */
export const centreSpread = (d: BookDims): number => Math.floor(d.sheets / 2) + 1;

/** A leaf turning: which, which way, how far (0 → 1). A corner lifted under the mouse is not one (it lies still). */
export interface LegTurn {
  leaf: number;
  dir: 1 | -1;
  p: number;
}

/** The part of a turn over which the legs sink (its last part, onto them) or rise (its first part, off them). */
export const LEGS_EASE = 0.25;

/** How covered the legs are: 0 in view (the centre spread open, or a leaf lifting off them), 1 under a leaf at rest.
 *  A leaf from the centre spread's right page on covers them lying on the left; one up to its left page, lying on the
 *  right. */
export function legsCover(d: BookDims, left: number, turns: readonly LegTurn[]): number {
  if (!d.stapled) return 1;
  const right = centreSpread(d);
  const turning = new Set(turns.map(t => t.leaf));
  // a leaf at rest over them: on the left from the right page on, or on the right up to the left page
  for (let leaf = 0; leaf < d.leaves; leaf++) {
    const onLeft = leaf < left;
    if (!turning.has(leaf) && (onLeft ? leaf >= right : leaf < right)) return 1;
  }
  let cover = 0;
  for (const t of turns) {
    // the side where this leaf covers them: the left for the right page's leaf and after, else the right
    const coversOnLeft = t.leaf >= right;
    const onto = (t.dir === 1) === coversOnLeft;
    const k = onto ? t.p : 1 - t.p;
    cover = Math.max(cover, smoothstep(1 - LEGS_EASE, 1, k));
  }
  return cover;
}

/** Where the legs lie: on the binding where the two top pages meet, sunk by `cover` into the paper (their wire's
 *  thickness and a half). */
export const insideZ = (d: BookDims, blocks: { left: number; right: number }, cover = 0, wireCm = 0): number =>
  bindingZ(d, blocks) - cover * 1.5 * wireCm;

/** Where the crowns lie: on the fold's apex — a half round from the back cover's binding edge (`back`, its height) to
 *  the front's —, outward by half the fold's width and the wire's half. They show with the fold (the open book: under
 *  it, too narrow to draw). */
export function crownPlace(back: number, front: number, wireCm: number): { x: number; z: number } {
  const span = Math.abs(front - back);
  const out = front >= back ? -1 : 1;
  return { x: out * (span / 2 + wireCm / 2), z: (back + front) / 2 };
}
