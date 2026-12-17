// The home book's drawing kit: the Dessin's own shapes (`shapePath`: what « Points » makes of a shape) and free
// paths, placed on a page's canvas (canvas pixels, turned around their centre), and the brush's strokes. Colours are
// written `#rrggbb` here and stored `#rrggbbaa`, as the drawing's document wants them.
import { newId, shapePath, strokeOf } from '@slopesque/draw';

/** `#rrggbb` or `#rrggbbaa` → `#rrggbbaa`, lower case. */
export const rgba = c => (c.length === 7 ? `${c}ff` : c).toLowerCase();

/** The palette of the book (its text's). */
export const C = {
  night: '#1f2a5c',
  cream: '#fff8e7',
  sun: '#ffcc33',
  coral: '#ff7a6b',
  meadow: '#6cc070',
  sky: '#8fd3ff',
  ink: '#26305f',
  grey: '#9aa0b4',
  white: '#ffffff',
  pale: '#ffe9a6',
};

const turn = (p, deg) => {
  if (!deg) return p;
  const a = (deg * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
};

/** A path of a local plane (centred on 0) turned by `rot` degrees, then moved to `at`. */
function place(path, at, rot = 0) {
  const node = n => {
    const p = turn(n.p, rot);
    return {
      ...n,
      p: { x: p.x + at.x, y: p.y + at.y },
      in: n.in && turn(n.in, rot),
      out: n.out && turn(n.out, rot),
    };
  };
  return { ...path, subpaths: path.subpaths.map(s => ({ ...s, nodes: s.nodes.map(node) })) };
}

const paint = (fill, stroke, width) => ({
  fill: fill ? rgba(fill) : null,
  stroke: stroke ? strokeOf(rgba(stroke), width ?? 6) : null,
});

/** One of the Dessin's shapes (rect, ellipse, triangle, polygon, star, heart, bubble, line, arrow), `w` × `h`,
 *  centred on `at`, turned by `rot`. */
export function shape(kind, at, o) {
  const { w, h = w, rot = 0, corner = 0, sides, inner = 0.45, fill = null, stroke = null, width } = o;
  const layer = {
    shape: kind,
    w,
    h,
    corner,
    sides: sides ?? (kind === 'star' ? 5 : 6),
    inner,
    ...paint(fill, stroke, width),
  };
  return place(shapePath(layer), at, rot);
}

/** A circle of radius `r`. */
export const disc = (at, r, fill, o = {}) => shape('ellipse', at, { w: 2 * r, fill, ...o });

/** A Catmull-Rom tangent at `i` of the points `pts`. */
function tangent(pts, i, closed, k) {
  const n = pts.length;
  const prev = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)];
  const next = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
  return { x: ((next.x - prev.x) * k) / 2, y: ((next.y - prev.y) * k) / 2 };
}

/** A free path through `pts` (canvas pixels): straight between its points, or smooth (`smooth` 0–1), closed or not. */
export function path(pts, { closed = false, smooth = 0, fill = null, stroke = null, width } = {}) {
  const nodes = pts.map((p, i) => {
    if (!smooth) return { p, in: null, out: null, kind: 'corner' };
    const t = tangent(pts, i, closed, smooth / 1.5);
    return { p, in: { x: -t.x, y: -t.y }, out: t, kind: 'smooth' };
  });
  return { id: newId(), subpaths: [{ nodes, closed }], ...paint(fill, stroke, width), rule: 'nonzero' };
}

/** Points every `step` pixels along the polyline `pts`, as a hand draws them (the brush's outline needs them close). */
function sampled(pts, step) {
  if (pts.length < 2) return pts;
  const out = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let j = 1; j <= n; j++) out.push({ x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n });
  }
  return out;
}

/** A brush stroke through `pts` (canvas pixels, the ink layer's own plane being the canvas'), sampled as drawn. */
export const brush = (pts, colour, size, o = {}) => ({
  id: newId(),
  pts: sampled(pts, Math.max(2, size / 4)).flatMap(p => [p.x, p.y]),
  size,
  colour: rgba(colour),
  smoothing: o.smoothing ?? 0.6,
  thinning: o.thinning ?? 0.2,
});

/** A dotted brush line: short strokes along `pts` (sampled every `step` pixels, each `dash` long). */
export function dotted(pts, colour, size, { step = 60, dash = 18 } = {}) {
  const out = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let d = 0; d + dash <= len; d += step) {
      const u = d / len,
        v = (d + dash) / len;
      const at = t => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      out.push(brush([at(u), at((u + v) / 2), at(v)], colour, size, { thinning: 0 }));
    }
  }
  return out;
}

/** Points on an arc of centre `c`, radius `r` (or rx, ry), from `a0` to `a1` degrees. */
export function arc(c, r, a0, a1, n = 24, ry = r) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180;
    return { x: c.x + r * Math.cos(a), y: c.y + ry * Math.sin(a) };
  });
}

/** A soft shadow under a layer (the Dessin's « Ombre »). */
export const shadow = (k = 1) => ({ kind: 'shadow', dx: 10 * k, dy: 14 * k, blur: 24 * k, colour: '#1f2a5c40' });

/** Paths drawn around 0 (a figure's own plane), turned by `rot` and moved to `at`. */
export const group = (paths, at, rot = 0) => paths.map(p => place(p, at, rot));
/** A point of a figure's plane: `k` its scale. */
export const o = (x, y) => ({ x, y });
