// Where the caret of a writing box is drawn (BoxCaret.tsx), in the box's own pixels: the box may be scaled (a book's
// page at its zoom), turned or flipped on the way to the screen, and what the browser says of the caret is on the
// screen. Three points of the box seen on the screen (its top left, top right and bottom left corners) give the way
// back; the caret's line on the screen (its bounding box: its middle is the caret's middle, its diagonal its length
// whatever the turn) is brought back to the box, with the width that makes `screenWidth` on the screen. Pure.

export interface ScreenPoint {
  x: number;
  y: number;
}

/** The box on the screen: where three of its corners are, and its size in its own pixels. */
export interface BoxFrame {
  topLeft: ScreenPoint;
  topRight: ScreenPoint;
  bottomLeft: ScreenPoint;
  width: number;
  height: number;
}

/** A line on the screen, as the browser gives it (its bounding box). */
export interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The caret in the box's own pixels (its line upright there: the box turns it with the text). */
export interface BoxCaretPlace {
  left: number;
  top: number;
  width: number;
  height: number;
}

/** The caret `r` (on the screen) in the box `f`'s own pixels, `screenWidth` wide on the screen; null when the box is
 *  flat or empty on the screen (nothing to draw). */
export function caretInBox(f: BoxFrame, r: ScreenRect, screenWidth: number): BoxCaretPlace | null {
  if (f.width <= 0 || f.height <= 0) return null;
  const ax = { x: (f.topRight.x - f.topLeft.x) / f.width, y: (f.topRight.y - f.topLeft.y) / f.width };
  const ay = { x: (f.bottomLeft.x - f.topLeft.x) / f.height, y: (f.bottomLeft.y - f.topLeft.y) / f.height };
  const det = ax.x * ay.y - ax.y * ay.x;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-9) return null;
  const scale = Math.sqrt(Math.abs(det));
  const cx = (r.left + r.right) / 2 - f.topLeft.x,
    cy = (r.top + r.bottom) / 2 - f.topLeft.y;
  const u = (cx * ay.y - cy * ay.x) / det,
    v = (ax.x * cy - ax.y * cx) / det;
  const height = Math.hypot(r.right - r.left, r.bottom - r.top) / scale;
  const width = screenWidth / scale;
  const place = { left: u - width / 2, top: v - height / 2, width, height };
  return Object.values(place).every(Number.isFinite) && height > 0 ? place : null;
}
