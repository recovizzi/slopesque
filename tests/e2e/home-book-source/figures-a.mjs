// The home book's little drawings, first part: what pages 1 to 4 and the covers show (a pencil, an open book, sparks,
// a sun, a house, a cat asleep, a tree, a notepad). Each is a list of paths drawn around 0 at the scale `k` (about ten
// units wide), placed by `group` (geo.mjs) — the Dessin's shapes and free paths, nothing else.
import { arc, C, disc, group, o, path, shape } from './geo.mjs';

/** A pencil, its point to the left, turned by `rot`. */
export function pencil(at, k, rot = 0) {
  return group(
    [
      shape('rect', o(0.6 * k, 0), { w: 7 * k, h: 1.5 * k, fill: C.sun, stroke: C.ink, width: 0.12 * k }),
      shape('rect', o(4.5 * k, 0), {
        w: 1.3 * k,
        h: 1.5 * k,
        corner: 0.35 * k,
        fill: C.coral,
        stroke: C.ink,
        width: 0.12 * k,
      }),
      path([o(-2.9 * k, -0.75 * k), o(-2.9 * k, 0.75 * k), o(-5 * k, 0)], {
        closed: true,
        fill: '#f6d7a8',
        stroke: C.ink,
        width: 0.12 * k,
      }),
      path([o(-4.35 * k, -0.25 * k), o(-4.35 * k, 0.25 * k), o(-5 * k, 0)], { closed: true, fill: C.ink }),
      path([o(-2.9 * k, -0.25 * k), o(4.1 * k, -0.25 * k)], { stroke: '#e6a91f', width: 0.12 * k }),
    ],
    at,
    rot,
  );
}

/** An open book seen from the front: two cream pages leaning towards the fold. */
export function openBook(at, k) {
  const page = side =>
    path([o(0, -2.6 * k), o(side * 5 * k, -3.4 * k), o(side * 5.2 * k, 2.6 * k), o(0, 3.2 * k)], {
      closed: true,
      smooth: 0.15,
      fill: C.cream,
      stroke: '#d9c9a3',
      width: 0.1 * k,
    });
  const lines = side =>
    [0, 1, 2, 3].map(i =>
      path([o(side * 0.9 * k, (-1.6 + i * 1.1) * k), o(side * 4.2 * k, (-2.2 + i * 1.1) * k)], {
        stroke: '#e3d6b6',
        width: 0.16 * k,
      }),
    );
  return group(
    [
      path([o(-5.6 * k, -2.9 * k), o(5.6 * k, -2.9 * k), o(5.8 * k, 3.4 * k), o(0, 3.9 * k), o(-5.8 * k, 3.4 * k)], {
        closed: true,
        fill: '#3a4a8f',
      }),
      page(-1),
      page(1),
      ...lines(-1),
      ...lines(1),
      path([o(0, -2.6 * k), o(0, 3.2 * k)], { stroke: '#b9a77e', width: 0.22 * k }),
    ],
    at,
  );
}

/** Stars of three sizes rising from a point, as sparks. */
export function sparks(at, k) {
  const spots = [
    [-4, -2, 0.9],
    [-1.5, -4.5, 1.3],
    [2, -3, 0.8],
    [4.5, -5.5, 1.1],
    [0.5, -7, 0.7],
    [-3.5, -6.5, 0.6],
    [3, -8.2, 0.5],
    [-0.8, -9.2, 0.45],
  ];
  return spots.map(([x, y, r], i) =>
    shape('star', { x: at.x + x * k, y: at.y + y * k }, { w: 2 * r * k, rot: i * 17, fill: i % 3 ? C.sun : C.pale }),
  );
}

/** A sun: its disc (its rays are the brush's). */
export const sun = (at, r) => [
  disc(at, r, C.sun),
  disc({ x: at.x - r * 0.25, y: at.y - r * 0.25 }, r * 0.55, '#ffd95e'),
];

/** A house: a coral body, a night-blue roof, a door, a window. */
export function house(at, k) {
  return group(
    [
      shape('rect', o(0, 2 * k), { w: 8 * k, h: 6 * k, fill: C.coral }),
      path([o(-5 * k, -0.9 * k), o(5 * k, -0.9 * k), o(0, -5.4 * k)], { closed: true, fill: C.night }),
      shape('rect', o(-1.8 * k, 3.1 * k), { w: 2 * k, h: 3.8 * k, corner: 0.3 * k, fill: C.night }),
      disc(o(-1.25 * k, 3.3 * k), 0.18 * k, C.sun),
      shape('rect', o(2 * k, 1.3 * k), {
        w: 2.2 * k,
        h: 2.2 * k,
        corner: 0.2 * k,
        fill: C.sky,
        stroke: C.cream,
        width: 0.3 * k,
      }),
    ],
    at,
  );
}

/** A cat curled asleep, facing left. */
export function cat(at, k, fur = '#f0a35e') {
  const eye = x => path(arc(o(x * k, -0.9 * k), 0.38 * k, 20, 160, 8), { stroke: C.ink, width: 0.16 * k });
  return group(
    [
      path(arc(o(2.6 * k, 0.4 * k), 1.6 * k, -80, 120, 12), { stroke: fur, width: 0.7 * k }),
      shape('ellipse', o(1 * k, 0.4 * k), { w: 5.2 * k, h: 3 * k, fill: fur }),
      disc(o(-1.4 * k, -0.6 * k), 1.6 * k, fur),
      path([o(-2.8 * k, -1.2 * k), o(-2.5 * k, -3 * k), o(-1.6 * k, -2 * k)], { closed: true, fill: fur }),
      path([o(-1.2 * k, -2.1 * k), o(-0.3 * k, -2.9 * k), o(-0.1 * k, -1.2 * k)], { closed: true, fill: fur }),
      eye(-2),
      eye(-0.8),
      disc(o(-1.4 * k, -0.15 * k), 0.16 * k, C.coral),
    ],
    at,
  );
}

/** A tree: a round green crown on a trunk. */
export const tree = (at, k) =>
  group(
    [
      shape('rect', o(0, 2.5 * k), { w: 1.2 * k, h: 4 * k, corner: 0.3 * k, fill: '#9a6a43' }),
      disc(o(0, -1 * k), 3 * k, C.meadow),
      disc(o(-1 * k, -1.8 * k), 1.1 * k, '#84d088'),
    ],
    at,
  );

/** A notepad with its spiral, a few lines written. */
export function notepad(at, k, rot = 0) {
  return group(
    [
      shape('rect', o(0, 0), {
        w: 7 * k,
        h: 8.4 * k,
        corner: 0.5 * k,
        fill: C.white,
        stroke: '#c9cfe0',
        width: 0.12 * k,
      }),
      shape('rect', o(0, -3.7 * k), { w: 7 * k, h: 1 * k, fill: C.coral }),
      ...[-2.4, -1.2, 0, 1.2, 2.4].map(x => disc(o(x * k, -4.2 * k), 0.28 * k, C.ink)),
      ...[-1.6, -0.3, 1, 2.3].map((y, i) =>
        path([o(-2.6 * k, y * k), o((i === 3 ? 0.4 : 2.6) * k, y * k)], { stroke: C.sky, width: 0.3 * k }),
      ),
    ],
    at,
    rot,
  );
}
