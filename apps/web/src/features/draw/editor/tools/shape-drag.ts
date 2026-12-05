// The geometry of a shape drawn by dragging (the Formes tool), pure: from the press to the pointer, a box — a
// rectangle, an ellipse, a polygon or a star fill it —, or a segment — a line, an arrow (on the local x axis, the
// direction its rotation). Maj: a square, a circle, a heart of kept proportions, or an angle by 15°; Alt: from the centre (the press).
import { snapAngle, type Pt, type ShapeKind } from '@slopesque/draw';

export interface DragModifiers {
  shift: boolean;
  alt: boolean;
}

/** The shape's size and where it goes (its centre, its rotation in degrees). */
export interface DragShape {
  w: number;
  h: number;
  x: number;
  y: number;
  rotation: number;
}

/** Below this, a drag is a click: nothing is drawn. */
export const MIN_DRAG = 2;

const isSegment = (shape: ShapeKind) => shape === 'line' || shape === 'arrow';

/** An arrow's head: wide enough for its outline. */
export const arrowHead = (stroke: number) => Math.max(12, stroke * 4);

export function dragShape(a: Pt, b: Pt, shape: ShapeKind, m: DragModifiers, stroke: number): DragShape | null {
  if (isSegment(shape)) {
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < MIN_DRAG) return null;
    let angle = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    if (m.shift) angle = snapAngle(angle);
    const r = (angle * Math.PI) / 180;
    const half = m.alt ? 0 : len / 2;
    return {
      w: m.alt ? 2 * len : len,
      h: shape === 'arrow' ? arrowHead(stroke) : 0,
      x: a.x + Math.cos(r) * half,
      y: a.y + Math.sin(r) * half,
      rotation: angle,
    };
  }
  let dx = b.x - a.x;
  let dy = b.y - a.y;
  if (m.shift) {
    const s = Math.max(Math.abs(dx), Math.abs(dy));
    dx = (dx < 0 ? -1 : 1) * s;
    dy = (dy < 0 ? -1 : 1) * s;
  }
  const w = Math.abs(dx) * (m.alt ? 2 : 1);
  const h = Math.abs(dy) * (m.alt ? 2 : 1);
  if (w < MIN_DRAG && h < MIN_DRAG) return null;
  return { w, h, x: m.alt ? a.x : a.x + dx / 2, y: m.alt ? a.y : a.y + dy / 2, rotation: 0 };
}
