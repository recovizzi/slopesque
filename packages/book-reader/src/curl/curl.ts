// The page curl (spec § 4.4, D-04): a sheet folded over a cylinder, in the sheet's frame — the binding on x = 0, the
// sheet over x ∈ [0, W], y ∈ [0, H] (y up). This TypeScript copy places the shadows, finds the page under the
// pointer and is tested; `curl-glsl.ts` is its copy for the vertex shader, kept equivalent by a test (1e-3 cm).
//
// From the grab point G (on the sheet at rest) and the pointer T (on the book's plane):
//   1. T is kept where the sheet cannot stretch: no farther from the binding's corners than G is (two discs);
//   2. the fold's normal n points from T to G; the axis lies where the grabbed point lands under the pointer: on the
//      cylinder while the pointer is within πR of G (x − sin x = d/R: the edge rises on the whole radius from the
//      first millimetre, never a tight crease), past it once the pointer is further (G flipped on top, z = 2R, the
//      axis on the bisector of G and T moved by πR/2 toward T): the finger keeps the point it took;
//   3. a point at a signed distance s past the axis stays flat (s ≤ 0), rolls on the cylinder (0 < s ≤ πR), or lies
//      flipped on top (s > πR);
//   4. the radius never lets the binding column roll (the axis stays on the far side of both spine corners);
//   5. the sheet rises in an arch as it turns: a rotation about the binding by β, the fore-edge lifted by
//      L·sin(πp) — a rotation keeps every length, where a lift added to z alone would stretch the sheet (3.6 % at
//      the default lift; the grid keeps its lengths at 1 %).
// A sheet turning back (left to right) is the same curl in a mirrored frame (`side` = -1).
import { clamp, dist, smoothstep, type Vec2 } from '../math.js';

export interface CurlParams {
  /** Grab point, on the sheet at rest. */
  G: Vec2;
  /** The pointer, already constrained (`constrainTarget`). */
  T: Vec2;
  /** The sheet's size, cm. */
  W: number;
  H: number;
  /** The cylinder's radius in use (the landing's flattening applied), cm. */
  R: number;
  /** The fore-edge's lift at the middle of the turn, cm. */
  lift: number;
  /** The turn's progress, 0 → 1. */
  p: number;
  /** 1: the sheet's frame is the right page's; -1: mirrored (a sheet at rest on the left, or turning back). */
  side: 1 | -1;
}

/** What every vertex of a sheet shares: the fold's normal, a point of its axis, the radius, the arch's angle. */
export interface CurlFrame {
  flat: boolean;
  nx: number;
  ny: number;
  ax: number;
  ay: number;
  R: number;
  beta: number;
  side: 1 | -1;
}

export interface CurledVertex {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
}

const EPS = 1e-6;

/** Keeps T where the sheet does not stretch: within the two discs around the binding's corners that G lies on. With
 *  `minRadius`, a little further in, so that the fold always has room for that radius (no crease inside a cell of the
 *  grid, which would shorten its lines): |A − T|² + π·minRadius·|G − T| ≤ |A − G|² for both corners A. */
export function constrainTarget(G: Vec2, T: Vec2, H: number, minRadius = 0): Vec2 {
  const top = { x: 0, y: H };
  const bottom = { x: 0, y: 0 };
  const rTop = dist(G, top);
  const rBottom = dist(G, bottom);
  const inside = (p: Vec2) => dist(p, top) <= rTop + EPS && dist(p, bottom) <= rBottom + EPS;
  let c = T;
  if (!inside(T)) {
    const onCircle = (o: Vec2, r: number): Vec2 => {
      const d = dist(T, o);
      return d < EPS ? { x: o.x + r, y: o.y } : { x: o.x + ((T.x - o.x) * r) / d, y: o.y + ((T.y - o.y) * r) / d };
    };
    const candidates = [onCircle(top, rTop), onCircle(bottom, rBottom)].filter(inside);
    // the discs' circles meet at G and at its mirror across the binding: the lens' two tips
    if (candidates.length === 0) candidates.push(G, { x: -G.x, y: G.y });
    c = candidates.reduce((a, b) => (dist(a, T) <= dist(b, T) ? a : b));
  }
  if (minRadius <= 0 || G.x <= Math.PI * minRadius) return c;
  const room = (p: Vec2) =>
    Math.max(
      dist(p, top) ** 2 + Math.PI * minRadius * dist(p, G) - rTop * rTop,
      dist(p, bottom) ** 2 + Math.PI * minRadius * dist(p, G) - rBottom * rBottom,
    ) <= EPS;
  if (room(c)) return c;
  // the set is convex and holds (0, G.y): the farthest point of the segment toward c that has room
  const from = { x: 0, y: G.y };
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (room({ x: from.x + (c.x - from.x) * mid, y: from.y + (c.y - from.y) * mid })) lo = mid;
    else hi = mid;
  }
  return { x: from.x + (c.x - from.x) * lo, y: from.y + (c.y - from.y) * lo };
}

/** The turn's progress from the grab and the pointer: 0 at rest, 1 when G has reached its mirror. */
export const progressOf = (G: Vec2, T: Vec2): number => (G.x <= EPS ? 0 : clamp((G.x - T.x) / (2 * G.x), 0, 1));

/** The radius at the end of a turn: down to 0 over the last `landing` part, for a clean landing. */
export const landingRadius = (R: number, p: number, landing: number): number =>
  landing <= 0 ? R : R * smoothstep(0, 1, (1 - p) / landing);

/** The angle the whole sheet is lifted by about the binding (the fore edge raised by `lift`, most at mid-turn), never
 *  more than the fold's height over a page: the part laid over keeps above the pages it reaches while the fold
 *  flattens. The shader receives its cosine and sine (`uLiftTurn`), computed here once per sheet. */
export const liftAngle = (c: CurlParams): number =>
  Math.min(Math.asin(clamp((c.lift * Math.sin(Math.PI * c.p)) / c.W, 0, 1)), Math.atan2(2 * c.R, c.W));

/** x − sin x and its slope 1 − cos x, by their series near 0 (no cancellation in single precision). */
const rollLength = (x: number) => (x < 0.1 ? x ** 3 / 6 - x ** 5 / 120 : x - Math.sin(x));
const rollSlope = (x: number) => (x < 0.1 ? x ** 2 / 2 - x ** 4 / 24 : 1 - Math.cos(x));

/** The angle a point rolls on the cylinder to land q radii before where it lay: x − sin x = q, x ∈ [0, π]. */
export function rollAngle(q: number): number {
  if (q <= 0) return 0;
  if (q >= Math.PI) return Math.PI;
  let x = Math.min(Math.cbrt(6 * q), Math.PI);
  for (let i = 0; i < 8; i++) x = clamp(x - (rollLength(x) - q) / Math.max(rollSlope(x), 1e-6), 0, Math.PI);
  return x;
}

/** How far before the grabbed point the axis lies, the pointer at `d` from it: G on the cylinder, or flipped. */
export function reachOf(d: number, R: number): number {
  if (R < EPS || d >= Math.PI * R) return (d + Math.PI * R) / 2;
  return R * rollAngle(d / R);
}

/** The largest radius whose axis stays within `room` before the grabbed point (`reachOf` grows with the radius). */
export function spineRadius(d: number, room: number): number {
  if (room <= d / 2) return 0;
  if (room <= d) return (2 * room - d) / Math.PI;
  // on the cylinder: R·x = room and x − sin x = d / R, so sin x / x = 1 − d / room
  const c = 1 - d / room;
  let lo = 0;
  let hi = Math.PI;
  for (let i = 0; i < 32; i++) {
    const mid = (lo + hi) / 2;
    if (Math.sin(mid) / mid > c) lo = mid;
    else hi = mid;
  }
  return room / ((lo + hi) / 2);
}

/** The fold shared by every vertex (the same steps as `mphCurlFrame` in the shader). */
export function curlFrame(c: CurlParams): CurlFrame {
  const gx = c.G.x - c.T.x;
  const gy = c.G.y - c.T.y;
  const d = Math.hypot(gx, gy);
  const beta = liftAngle(c);
  if (d < EPS) return { flat: true, nx: 1, ny: 0, ax: 0, ay: 0, R: 0, beta, side: c.side };
  const nx = gx / d;
  const ny = gy / d;
  // the binding's corners must stay on the flat side of the axis: the room before G
  const room = Math.min(c.G.x * nx + c.G.y * ny, c.G.x * nx + (c.G.y - c.H) * ny);
  const R = Math.max(0, Math.min(c.R, spineRadius(d, room)));
  const reach = reachOf(d, R);
  return { flat: false, nx, ny, ax: c.G.x - nx * reach, ay: c.G.y - ny * reach, R, beta, side: c.side };
}

/** A point of the sheet at rest, curled: its place and its normal (the front face's), in the sheet's frame. */
export function curlVertex(px: number, py: number, f: CurlFrame): CurledVertex {
  let x = px;
  let y = py;
  let z = 0;
  let nx = 0;
  let ny = 0;
  let nz = 1;
  if (!f.flat) {
    const s = (px - f.ax) * f.nx + (py - f.ay) * f.ny;
    if (s > 0) {
      if (f.R > EPS && s <= Math.PI * f.R) {
        const a = s / f.R;
        const k = -s + f.R * Math.sin(a);
        x = px + f.nx * k;
        y = py + f.ny * k;
        z = f.R * (1 - Math.cos(a));
        const sa = Math.sin(a);
        nx = -f.nx * sa;
        ny = -f.ny * sa;
        nz = Math.cos(a);
      } else {
        const k = 2 * s - Math.PI * f.R;
        x = px - f.nx * k;
        y = py - f.ny * k;
        z = 2 * f.R;
        nz = -1;
      }
    }
  }
  // the arch: a rotation about the binding
  const cb = Math.cos(f.beta);
  const sb = Math.sin(f.beta);
  const rx = x * cb - z * sb;
  const rz = x * sb + z * cb;
  const rnx = nx * cb - nz * sb;
  const rnz = nx * sb + nz * cb;
  // mirrored: x flips, and so does the winding, hence the front face's normal
  return f.side === 1 ? { x: rx, y, z: rz, nx: rnx, ny, nz: rnz } : { x: -rx, y, z: rz, nx: rnx, ny: -ny, nz: -rnz };
}

/** The uniforms of a turning sheet: the pointer constrained, the progress, the radius. Held by a hand (`settling`
 *  false), the fold keeps at least `minRadius`; let go (a turn that finishes by itself), it flattens over the last
 *  `landing` part to land flat. */
export function curlParams(o: {
  G: Vec2;
  T: Vec2;
  W: number;
  H: number;
  radiusRatio: number;
  liftRatio: number;
  landing: number;
  minRadius: number;
  settling: boolean;
  side: 1 | -1;
}): CurlParams {
  const T = constrainTarget(o.G, o.T, o.H, o.settling ? 0 : o.minRadius);
  const p = progressOf(o.G, T);
  const R = o.radiusRatio * o.W;
  return {
    G: o.G,
    T,
    W: o.W,
    H: o.H,
    R: o.settling ? landingRadius(R, p, o.landing) : Math.max(o.minRadius, R),
    lift: o.liftRatio * o.W,
    p,
    side: o.side,
  };
}

/** The smallest fold a held sheet keeps: tighter than a cell of its grid (in any direction), a crease would shorten
 *  the drawn lines. */
export const minCurlRadius = (W: number, H: number, segments: readonly [number, number]): number =>
  0.9 * Math.max(W / segments[0], H / segments[1]);
