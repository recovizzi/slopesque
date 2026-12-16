// A stapled book's staples (« non relié », R2B-03), pure: where they sit along the fold and when they show. The wire
// goes through the fold of every sheet: its crown lies on the outside of the fold (seen on the closed book's back),
// its two legs are bent flat inside, along the gutter of the centre spread (the middle of the book). Elsewhere they
// are hidden by the pages.
import type { StaplesPreset } from '@slopesque/book';
import { restZ, type BookDims } from './layout.js';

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

/** The leaves on top at the centre spread: the last on the left, the first on the right. */
const centreLeaves = (d: BookDims): [number, number] => [centreSpread(d) - 1, centreSpread(d)];

export interface StaplesShown {
  /** The legs, flat in the gutter of the centre spread: shown while it lies open, no leaf over them turning. */
  inside: boolean;
  /** The crowns, on the outside of the fold: shown while the book is closed (on its cover or its back cover). */
  outside: boolean;
}

/** What shows for the leaves on the left and the leaves turning (a corner lifted under the mouse does not count). */
export function staplesShown(d: BookDims, left: number, turning: readonly number[]): StaplesShown {
  const [l, r] = centreLeaves(d);
  return {
    inside: d.stapled && left === centreSpread(d) && !turning.some(leaf => leaf === l || leaf === r),
    outside: d.stapled && (left <= 0 || left >= d.leaves),
  };
}

/** Where the legs lie: the top of the taller of the two blocks of the centre spread. */
export const insideZ = (d: BookDims, blocks: { left: number; right: number }): number =>
  restZ(d, Math.max(blocks.left, blocks.right));

/** Where the crowns lie: on the fold's outside — toward −x when the book lies on its cover, +x on its back cover —,
 *  at the middle of the book's thickness. */
export const outsidePlace = (d: BookDims, left: number): { out: 1 | -1; z: number } => ({
  out: left >= d.leaves ? 1 : -1,
  z: d.pivot,
});
