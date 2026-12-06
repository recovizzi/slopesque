// The scale of CrownRating (openspec add-proposals-app, ui-library « Couronnes d'envie »), without a view: five crowns,
// a value of 0 to 10 by half crowns (a step of one is half a crown). What a pointer at x gives, what a key gives, how
// far each crown is filled, where a mark (the bubble, the others' average) stands, and the words a screen reader says.

export const CROWNS = 5;
export const RATING_MAX = 2 * CROWNS;

/** A whole value held to 0–10. */
export const clampRating = (v: number) => Math.round(Math.min(RATING_MAX, Math.max(0, v)));

/** A crown's box along the row (its client rect's left and right). */
export interface CrownSpan {
  left: number;
  right: number;
}

/** The value under a pointer at `x`, the crowns' boxes given from left to right: in crown i, its left half 2i + 1,
 *  its right half 2i + 2; in the gap before crown i, 2i (the one before full); past the last, 10. Before the first:
 *  0 while dragging (dragged left past it), otherwise null (a press or a hover beside the crowns sets nothing). */
export function valueAt(x: number, crowns: readonly CrownSpan[], dragging: boolean): number | null {
  const first = crowns[0];
  if (!first) return null;
  if (x < first.left) return dragging ? 0 : null;
  for (const [i, c] of crowns.entries()) {
    if (x < c.left) return 2 * i;
    if (x <= c.right) return 2 * i + (x < (c.left + c.right) / 2 ? 1 : 2);
  }
  return RATING_MAX;
}

const KEYS: Record<string, (v: number) => number> = {
  ArrowRight: v => v + 1,
  ArrowUp: v => v + 1,
  ArrowLeft: v => v - 1,
  ArrowDown: v => v - 1,
  PageUp: v => v + 2,
  PageDown: v => v - 2,
  Home: () => 0,
  End: () => RATING_MAX,
};

/** The value a key gives from `current` (← ↓ −1, → ↑ +1, Page ±2, Début 0, Fin 10, a digit itself), held to 0–10;
 *  null for any other key. */
export function keyedValue(key: string, current: number): number | null {
  const f = KEYS[key] ?? (/^[0-9]$/.test(key) ? () => Number(key) : null);
  return f && clampRating(f(current));
}

/** How far crown `i` is filled (0 to 1) by a value of 0–10, continuous (an average: 6,4 fills 3,2 crowns). */
export const crownFill = (value: number, i: number) => Math.min(1, Math.max(0, value / 2 - i));

/** The crown's shape spans x = 3 → 21 of its 24 × 24 grid (the `crown` icon): the share of its cell where a crown
 *  filled to `f` (0 to 1) ends. */
export const fillEdge = (f: number) => (3 + 18 * f) / 24;

/** Where a value of 0–10 ends along the row: the crown it ends in (`i`, 0–4) and the share of that crown's cell (`x`,
 *  0–1) — the bubble's place over a value, the line's at the others' average. A whole crown ends at its right edge. */
export function markAt(value: number): { i: number; x: number } {
  const v = Math.min(RATING_MAX, Math.max(0, value));
  const i = Math.max(0, Math.ceil(v / 2) - 1);
  return { i, x: fillEdge(v / 2 - i) };
}

/** A number to one decimal, in French (6,4). */
export const tenths = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR');

/** What a screen reader says (aria-valuetext): « 3,5 couronnes sur 5 (7 sur 10) ; moyenne des autres 6,4 sur 10 »,
 *  « Pas encore d’avis » without a value. */
export function ratingText(value: number | null, others: number | null): string {
  const crowns = value === null ? 0 : value / 2;
  const mine =
    value === null
      ? 'Pas encore d’avis'
      : `${tenths(crowns)} couronne${crowns >= 2 ? 's' : ''} sur ${CROWNS} (${value} sur ${RATING_MAX})`;
  return others === null ? mine : `${mine} ; moyenne des autres ${tenths(others)} sur ${RATING_MAX}`;
}
