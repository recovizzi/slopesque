// The 2D reader's zoom: the double page scaled about its middle, from ×1 to the preset's most (as the 3D reader), by
// the steps of − and +; zoomed, it is dragged, never so far that one of its edges passes the middle of the view. Pure:
// the reader applies it as a CSS transform (`translate(x, y) scale(zoom)`, CSS pixels).

export interface FlatView {
  zoom: number;
  x: number;
  y: number;
}

/** The double page as laid out at ×1 (CSS pixels). */
export interface FlatSize {
  w: number;
  h: number;
}

export const FLAT_REST: FlatView = { zoom: 1, x: 0, y: 0 };

/** The view moved back within its bounds: each edge of the double page at most at the middle of the view. */
function bounded(v: FlatView, size: FlatSize): FlatView {
  const reach = (side: number) => (v.zoom * side) / 2;
  const clamp = (p: number, side: number) => Math.max(-reach(side), Math.min(reach(side), p));
  return { zoom: v.zoom, x: clamp(v.x, size.w), y: clamp(v.y, size.h) };
}

/** The view zoomed by `factor` (between ×1 and `max`); back at ×1, the double page in its place. */
export function zoomFlat(v: FlatView, factor: number, max: number, size: FlatSize): FlatView {
  const zoom = Math.max(1, Math.min(max, v.zoom * factor));
  if (zoom <= 1) return FLAT_REST;
  const k = zoom / v.zoom;
  return bounded({ zoom, x: v.x * k, y: v.y * k }, size);
}

/** The view dragged by (dx, dy) CSS pixels: only when zoomed. */
export function panFlat(v: FlatView, dx: number, dy: number, size: FlatSize): FlatView {
  if (v.zoom <= 1) return v;
  return bounded({ zoom: v.zoom, x: v.x + dx, y: v.y + dy }, size);
}

/** The CSS transform of a view. */
export const flatTransform = (v: FlatView): string => `translate(${v.x}px, ${v.y}px) scale(${v.zoom})`;
