// The framing (spec § 4.6, T-050…T-056), pure: what the camera looks at and from how far. A perspective camera of
// `fovDeg` (vertical), looking down at the book by `tiltDeg`; the framed box (the open book in landscape, one page in
// portrait, the cover of the closed book) fills `fill` of the limiting dimension of the view. The zoom (×1 to ×max)
// moves the camera toward the point under the pointer, which stays under it; zoomed, the view pans in limits that keep
// at least 40 % of the screen on the book.
import { clamp, deg } from '../math.js';

/** A rectangle of the book's plane (cm). */
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface Frame {
  /** The point looked at (on the book's plane, z = height of the book's top). */
  cx: number;
  cy: number;
  cz: number;
  /** The camera's distance to that point. */
  d: number;
  tilt: number;
}

/** Where the camera is for a frame: above and in front (toward −y), looking at the target. */
export const cameraPosition = (f: Frame): [number, number, number] => [
  f.cx,
  f.cy - f.d * Math.sin(f.tilt),
  f.cz + f.d * Math.cos(f.tilt),
];

/** A point of the plane z = cz projected to normalized device coordinates (−1…1) for this frame. */
export function project(f: Frame, fovDeg: number, aspect: number, x: number, y: number, z = f.cz): [number, number] {
  const [px, py, pz] = cameraPosition(f);
  // camera basis: forward toward the target, up tilted, right along x
  const fx = 0;
  const fy = Math.sin(f.tilt);
  const fz = -Math.cos(f.tilt);
  const ux = 0;
  const uy = Math.cos(f.tilt);
  const uz = Math.sin(f.tilt);
  const dx = x - px;
  const dy = y - py;
  const dz = z - pz;
  const depth = dx * fx + dy * fy + dz * fz;
  const t = Math.tan(deg(fovDeg) / 2);
  const sx = dx / (depth * t * aspect);
  const sy = (dx * ux + dy * uy + dz * uz) / (depth * t);
  return [sx, sy];
}

/** The distance at which the box fills `fill` of the limiting dimension (its corners projected; a few halvings). */
export function fitDistance(
  box: Box,
  cz: number,
  aspect: number,
  fovDeg: number,
  tiltDeg: number,
  fill: number,
): number {
  const cx = (box.x0 + box.x1) / 2;
  const cy = (box.y0 + box.y1) / 2;
  const tilt = deg(tiltDeg);
  const extent = (d: number) => {
    const f = { cx, cy, cz, d, tilt };
    const pts = [
      project(f, fovDeg, aspect, box.x0, box.y0),
      project(f, fovDeg, aspect, box.x1, box.y0),
      project(f, fovDeg, aspect, box.x0, box.y1),
      project(f, fovDeg, aspect, box.x1, box.y1),
    ];
    const w = Math.max(...pts.map(p => p[0])) - Math.min(...pts.map(p => p[0]));
    const h = Math.max(...pts.map(p => p[1])) - Math.min(...pts.map(p => p[1]));
    return Math.max(w, h) / 2;
  };
  let lo = 1;
  let hi = 10_000;
  for (let i = 0; i < 60; i++) {
    const mid = Math.sqrt(lo * hi);
    if (extent(mid) > fill) lo = mid;
    else hi = mid;
  }
  return hi;
}

/** Portrait when the view is taller than wide (T-054). */
export const isPortrait = (aspect: number): boolean => aspect < 1;

export interface Framing {
  box: Box;
  tiltDeg: number;
}

/** The frame for a box: its center, the fitting distance. */
export function frameFor(f: Framing, cz: number, aspect: number, fovDeg: number, fill: number): Frame {
  return {
    cx: (f.box.x0 + f.box.x1) / 2,
    cy: (f.box.y0 + f.box.y1) / 2,
    cz,
    d: fitDistance(f.box, cz, aspect, fovDeg, f.tiltDeg, fill),
    tilt: deg(f.tiltDeg),
  };
}

/** The zoomed view: the base frame, the zoom and the pan (the look-at point moved on the plane). */
export interface ZoomView {
  zoom: number;
  px: number;
  py: number;
}

/** A frame zoomed and panned. */
export const zoomed = (base: Frame, z: ZoomView): Frame => ({
  ...base,
  cx: base.cx + z.px,
  cy: base.cy + z.py,
  d: base.d / z.zoom,
});

/** Zooms by `factor` keeping the plane's point (x, y) where it is on the screen (T-051). */
export function zoomAt(
  base: Frame,
  z: ZoomView,
  factor: number,
  zoomMax: number,
  at: { x: number; y: number } | null,
): ZoomView {
  const zoom = clamp(z.zoom * factor, 1, zoomMax);
  if (zoom === 1) return { zoom, px: 0, py: 0 };
  const cx = base.cx + z.px;
  const cy = base.cy + z.py;
  if (!at) return { zoom, px: z.px, py: z.py };
  const k = z.zoom / zoom;
  return { zoom, px: at.x - (at.x - cx) * k - base.cx, py: at.y - (at.y - cy) * k - base.cy };
}

/** The pan kept so that the book covers at least `keep` of the view on each axis (40 % of the screen: √0.4 by axis). */
export function clampPan(
  base: Frame,
  z: ZoomView,
  book: Box,
  view: { w: number; h: number },
  keep = Math.sqrt(0.4),
): ZoomView {
  const vw = view.w / z.zoom;
  const vh = view.h / z.zoom;
  const axis = (c: number, p: number, lo: number, hi: number, v: number) => {
    if (hi - lo < keep * v) return (lo + hi) / 2 - c;
    const min = lo + (keep - 0.5) * v;
    const max = hi - (keep - 0.5) * v;
    return clamp(c + p, min, max) - c;
  };
  return { zoom: z.zoom, px: axis(base.cx, z.px, book.x0, book.x1, vw), py: axis(base.cy, z.py, book.y0, book.y1, vh) };
}

/** The size of the plane seen at zoom 1 around the target: width and height (cm), for the pan's limits. */
export function viewSize(base: Frame, fovDeg: number, aspect: number): { w: number; h: number } {
  const h = 2 * base.d * Math.tan(deg(fovDeg) / 2);
  return { w: h * aspect, h: h / Math.cos(base.tilt) };
}
