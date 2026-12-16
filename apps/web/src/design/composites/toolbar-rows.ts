// How many rows a column that wraps (Toolbar `wrap`) has: as many of its buttons as the height its owner gives it
// holds — its own padding and border taken off, a gap between two —, at least one, never more than it has buttons
// (an empty row would still take its gap). Pure: measured by Toolbar.tsx.

export interface RowsRoom {
  /** The height its owner gives it (px). */
  room: number;
  /** A button's height, and the gap between two (px). */
  item: number;
  gap: number;
  /** Its own padding and border, top and bottom (px). */
  chrome: number;
  /** Its buttons. */
  count: number;
}

export function toolbarRows({ room, item, gap, chrome, count }: RowsRoom): number {
  if (count < 1 || item <= 0) return 1;
  const fit = Math.floor((room - chrome + gap) / (item + gap));
  return Math.max(1, Math.min(count, fit));
}
