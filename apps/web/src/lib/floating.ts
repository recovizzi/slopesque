// Where something that floats goes, from rectangles only (no DOM: tested in floating.test.ts). A window (emoji, GIF)
// next to its button: above it when there is room, else below, else as high as it fits; its right edge on the
// button's, inside the view. A menu against a link: just below it, else above, else as high as it fits; its left
// edge on the link's, inside the view. A bubble (a hover tip, a quoted message): above what is hovered, or below it near the top.

interface Rect {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
}
interface Size {
  width: number;
  height: number;
}

const MARGIN = 8; // from the edges of the view
const GAP = 6; // between the window and its button

/** A window of at most `maxW` × `maxH` next to `anchor`, inside `view`. */
export function floatingBox(anchor: Omit<Rect, 'width' | 'left'>, view: Size, maxW = 352, maxH = 380) {
  const width = Math.min(maxW, view.width - 2 * MARGIN),
    height = Math.min(maxH, view.height - 2 * MARGIN);
  const top =
    anchor.top - height - GAP >= MARGIN
      ? anchor.top - height - GAP
      : anchor.bottom + GAP + height <= view.height - MARGIN
        ? anchor.bottom + GAP
        : Math.max(MARGIN, view.height - height - MARGIN);
  const left = Math.max(MARGIN, Math.min(view.width - width - MARGIN, anchor.right - width));
  return { top, left, width, height };
}

/** A menu of at most `maxW` × `maxH` against `anchor` (a link): just below it, else just above, else as high as it
 *  fits; its left edge on the link's, inside `view`. */
export function menuBox(anchor: Rect, view: Size, maxW: number, maxH: number) {
  const width = Math.min(maxW, view.width - 2 * MARGIN),
    height = Math.min(maxH, view.height - 2 * MARGIN);
  const top =
    anchor.bottom + GAP + height <= view.height - MARGIN
      ? anchor.bottom + GAP
      : anchor.top - height - GAP >= MARGIN
        ? anchor.top - height - GAP
        : Math.max(MARGIN, view.height - height - MARGIN);
  const left = Math.max(MARGIN, Math.min(view.width - width - MARGIN, anchor.left));
  return { top, left, width, height };
}

/** A bubble of `size` above `target` (below it when there is no room above), its left on the target's (or centred
 *  on it), 4 px at least from the sides of the view. */
export function bubbleAt(target: Rect, size: Size, viewWidth: number, centre: boolean) {
  const left = Math.max(
    4,
    Math.min(viewWidth - size.width - 4, centre ? target.left + target.width / 2 - size.width / 2 : target.left),
  );
  const top = target.top - size.height - 6 < 4 ? target.bottom + 6 : target.top - size.height - 6;
  return { left, top };
}

/** How far to move `box` so that it lies inside `bounds`, `MARGIN` px from its sides (a box larger than the room: its
 *  top and left edges kept in view). A menu that opens against a button near an edge of its panel. */
export function shiftInto(
  box: Pick<Rect, 'top' | 'bottom' | 'left' | 'right'>,
  bounds: Pick<Rect, 'top' | 'bottom' | 'left' | 'right'>,
): { dx: number; dy: number } {
  const axis = (lo: number, hi: number, from: number, to: number) => {
    if (hi - lo > to - from - 2 * MARGIN) return from + MARGIN - lo;
    return lo < from + MARGIN ? from + MARGIN - lo : hi > to - MARGIN ? to - MARGIN - hi : 0;
  };
  return {
    dx: axis(box.left, box.right, bounds.left, bounds.right),
    dy: axis(box.top, box.bottom, bounds.top, bounds.bottom),
  };
}

/** The tallest a box may be inside `bounds`, `MARGIN` px from its top and bottom: a menu held there scrolls. */
export const heightInto = (bounds: Pick<Rect, 'top' | 'bottom'>): number =>
  Math.max(0, bounds.bottom - bounds.top - 2 * MARGIN);
