// The home book's little drawings, second part: what pages 5 to 10 show (a rainbow, an elephant, a strawberry, a
// butterfly, notes of music, fir trees, a door, snowflakes, the three bindings, a file, a reader, a printer, an
// envelope, a calendar, friends). Drawn around 0 at the scale `k`, placed by `group` (geo.mjs).
import { arc, C, disc, group, o, path, shape } from './geo.mjs';
import { house } from './figures-a.mjs';

export function rainbow(at, k) {
  const bands = ['#ff6b6b', '#ffa94d', C.sun, C.meadow, '#4dabf7', '#9775fa'];
  return group(
    bands.map((c, i) => path(arc(o(0, 0), (6 - i * 0.7) * k, 180, 360, 24), { stroke: c, width: 0.72 * k })),
    at,
  );
}

export function elephant(at, k, rot = 0) {
  const grey = '#a7b0c8';
  return group(
    [
      ...[-2.2, -0.6, 1, 2.4].map(x =>
        shape('rect', o(x * k, 2.3 * k), { w: 1.1 * k, h: 2.6 * k, corner: 0.4 * k, fill: grey }),
      ),
      shape('ellipse', o(0.3 * k, 0.2 * k), { w: 6.4 * k, h: 4.4 * k, fill: grey }),
      path([o(-3.4 * k, -0.4 * k), o(-4.4 * k, 1.4 * k), o(-4 * k, 3.2 * k), o(-3.2 * k, 3.3 * k)], {
        smooth: 0.8,
        stroke: grey,
        width: 0.9 * k,
      }),
      disc(o(-2.6 * k, -1 * k), 1.9 * k, grey),
      shape('ellipse', o(-1.6 * k, -1 * k), { w: 1.9 * k, h: 2.6 * k, fill: '#c3cadd' }),
      disc(o(-3.2 * k, -1.5 * k), 0.22 * k, C.ink),
    ],
    at,
    rot,
  );
}

export function strawberry(at, k, rot = 0) {
  return group(
    [
      shape('heart', o(0, 0.4 * k), { w: 4 * k, h: 4.4 * k, rot: 180, fill: '#f0505a' }),
      ...[
        [-0.9, -0.2],
        [0.8, -0.1],
        [0, 0.8],
        [-0.6, 1.6],
        [0.7, 1.5],
        [0, 2.4],
      ].map(([x, y]) => shape('ellipse', o(x * k, y * k), { w: 0.18 * k, h: 0.3 * k, fill: C.pale })),
      shape('star', o(0, -1.8 * k), { w: 2.6 * k, h: 1.4 * k, inner: 0.4, fill: C.meadow }),
    ],
    at,
    rot,
  );
}

export function butterfly(at, k, rot = 0) {
  return group(
    [
      shape('ellipse', o(-1.4 * k, -1 * k), { w: 2.8 * k, h: 2.2 * k, rot: -30, fill: '#7c8cff' }),
      shape('ellipse', o(1.4 * k, -1 * k), { w: 2.8 * k, h: 2.2 * k, rot: 30, fill: '#7c8cff' }),
      shape('ellipse', o(-1.1 * k, 1 * k), { w: 2 * k, h: 1.6 * k, rot: 30, fill: C.sky }),
      shape('ellipse', o(1.1 * k, 1 * k), { w: 2 * k, h: 1.6 * k, rot: -30, fill: C.sky }),
      shape('ellipse', o(0, 0), { w: 0.6 * k, h: 3.6 * k, fill: C.ink }),
      path([o(-0.1 * k, -1.7 * k), o(-0.8 * k, -2.8 * k)], { stroke: C.ink, width: 0.15 * k }),
      path([o(0.1 * k, -1.7 * k), o(0.8 * k, -2.8 * k)], { stroke: C.ink, width: 0.15 * k }),
    ],
    at,
    rot,
  );
}

/** A note of music (`double`: two notes joined). */
export function note(at, k, double = false, colour = C.night) {
  const one = x => [
    shape('ellipse', o(x, 2 * k), { w: 1.6 * k, h: 1.1 * k, rot: -20, fill: colour }),
    shape('rect', o(x + 0.7 * k, 0), { w: 0.25 * k, h: 4 * k, fill: colour }),
  ];
  const flag = double
    ? [
        path([o(0.7 * k, -2 * k), o(3.2 * k, -2.6 * k), o(3.2 * k, -1.6 * k), o(0.7 * k, -1 * k)], {
          closed: true,
          fill: colour,
        }),
      ]
    : [
        path([o(0.7 * k, -2 * k), o(2 * k, -0.6 * k), o(1.6 * k, 0.6 * k)], {
          smooth: 0.8,
          stroke: colour,
          width: 0.35 * k,
        }),
      ];
  return group([...one(0), ...(double ? one(2.5 * k) : []), ...flag], at);
}

export const fir = (at, k) =>
  group(
    [
      shape('rect', o(0, 4.2 * k), { w: 0.9 * k, h: 1.6 * k, fill: '#8a5a3c' }),
      shape('triangle', o(0, 2.2 * k), { w: 5 * k, h: 3 * k, fill: '#3f9a55' }),
      shape('triangle', o(0, 0.3 * k), { w: 4 * k, h: 2.8 * k, fill: '#4cae60' }),
      shape('triangle', o(0, -1.6 * k), { w: 2.8 * k, h: 2.6 * k, fill: C.meadow }),
    ],
    at,
  );

export const door = (at, k) =>
  group(
    [
      shape('rect', o(0, 0), { w: 4.4 * k, h: 7.6 * k, corner: 0.3 * k, fill: C.night }),
      shape('rect', o(0, -1.8 * k), { w: 3 * k, h: 2.6 * k, corner: 0.2 * k, fill: '#2d3b7a' }),
      shape('rect', o(0, 1.8 * k), { w: 3 * k, h: 2.6 * k, corner: 0.2 * k, fill: '#2d3b7a' }),
      disc(o(1.6 * k, 0.2 * k), 0.3 * k, C.sun),
    ],
    at,
  );

export function snowflake(at, r) {
  const arms = [0, 60, 120].map(a => {
    const t = (a * Math.PI) / 180;
    return path([o(-r * Math.cos(t), -r * Math.sin(t)), o(r * Math.cos(t), r * Math.sin(t))], {
      stroke: C.white,
      width: r * 0.16,
    });
  });
  return group([...arms, disc(o(0, 0), r * 0.18, C.white)], at);
}

/** The three bindings standing side by side: hard bound, stapled, perfect bound. */
export function bindings(at, k) {
  const hard = [
    shape('rect', o(-7 * k, 0), { w: 5.2 * k, h: 7.4 * k, corner: 0.25 * k, fill: C.night }),
    shape('rect', o(-6.8 * k, 0), { w: 4.4 * k, h: 6.6 * k, fill: C.cream }),
    shape('rect', o(-6.6 * k, 0), { w: 4.6 * k, h: 7.4 * k, corner: 0.2 * k, fill: '#2b3a7e' }),
    shape('star', o(-6.6 * k, -1 * k), { w: 1.8 * k, fill: C.sun }),
  ];
  const stapled = [
    shape('rect', o(0, 0.4 * k), { w: 4.4 * k, h: 6.6 * k, corner: 0.1 * k, fill: C.coral }),
    shape('rect', o(-2.05 * k, 0.4 * k), { w: 0.3 * k, h: 6.6 * k, fill: '#e8685a' }),
    ...[-1.2, 2].map(y => shape('rect', o(-2.05 * k, y * k), { w: 0.22 * k, h: 1 * k, fill: '#8e94a8' })),
    shape('heart', o(0.3 * k, -0.5 * k), { w: 1.6 * k, fill: C.cream }),
  ];
  const perfect = [
    shape('rect', o(6.2 * k, 0.2 * k), { w: 4.6 * k, h: 7 * k, corner: 0.1 * k, fill: C.sun }),
    shape('rect', o(4.2 * k, 0.2 * k), { w: 0.9 * k, h: 7 * k, fill: '#e6ad1f' }),
    ...[-2, -1.4, -0.8].map(y => path([o(5.2 * k, y * k), o(7.6 * k, y * k)], { stroke: '#c98d10', width: 0.2 * k })),
  ];
  return group([...hard, ...stapled, ...perfect], at);
}

/** A sheet with its corner folded and a star on it. */
export const sheetFile = (at, k) =>
  group(
    [
      path(
        [o(-2.6 * k, -3.4 * k), o(1.4 * k, -3.4 * k), o(2.6 * k, -2.2 * k), o(2.6 * k, 3.4 * k), o(-2.6 * k, 3.4 * k)],
        {
          closed: true,
          fill: C.white,
          stroke: '#c9cfe0',
          width: 0.12 * k,
        },
      ),
      path([o(1.4 * k, -3.4 * k), o(1.4 * k, -2.2 * k), o(2.6 * k, -2.2 * k)], { closed: true, fill: '#dfe4f2' }),
      shape('star', o(0, 0.3 * k), { w: 2.4 * k, fill: C.sun }),
    ],
    at,
  );

export const reader = (at, k) =>
  group(
    [
      shape('rect', o(0, 0), { w: 5 * k, h: 7 * k, corner: 0.7 * k, fill: '#5f6680' }),
      shape('rect', o(0, -0.4 * k), { w: 4 * k, h: 5.4 * k, corner: 0.2 * k, fill: C.cream }),
      ...[-2, -1.2, -0.4, 0.4, 1.2].map(y =>
        path([o(-1.5 * k, y * k), o(1.5 * k, y * k)], { stroke: '#c9bfa4', width: 0.18 * k }),
      ),
      disc(o(0, 2.95 * k), 0.25 * k, '#8d93aa'),
    ],
    at,
  );

export const printer = (at, k) => [
  ...group(
    [
      shape('rect', o(0, -2.6 * k), { w: 4.2 * k, h: 2.4 * k, fill: C.white, stroke: '#c9cfe0', width: 0.12 * k }),
      shape('rect', o(0, 0.4 * k), { w: 7 * k, h: 3.8 * k, corner: 0.6 * k, fill: '#7d86a6' }),
      disc(o(2.6 * k, -0.2 * k), 0.3 * k, C.meadow),
      shape('rect', o(0, 3.2 * k), { w: 4.6 * k, h: 3.2 * k, fill: C.white, stroke: '#c9cfe0', width: 0.12 * k }),
    ],
    at,
  ),
  ...house({ x: at.x, y: at.y + 3.1 * k }, 0.22 * k),
];

export const envelope = (at, k) =>
  group(
    [
      shape('rect', o(0, 0), { w: 7 * k, h: 4.6 * k, corner: 0.3 * k, fill: C.coral }),
      path([o(-3.5 * k, -2.3 * k), o(0, 0.6 * k), o(3.5 * k, -2.3 * k)], { stroke: '#e35d4f', width: 0.25 * k }),
      shape('heart', o(0.3 * k, -3.2 * k), { w: 2.6 * k, fill: '#ff4d6d', rot: 12 }),
    ],
    at,
  );

/** A calendar (its number is a text of the page). */
export const calendar = (at, k) =>
  group(
    [
      shape('rect', o(0, 0), {
        w: 5 * k,
        h: 5 * k,
        corner: 0.4 * k,
        fill: C.cream,
        stroke: '#e3d6b6',
        width: 0.12 * k,
      }),
      shape('rect', o(0, -2 * k), { w: 5 * k, h: 1.2 * k, corner: 0.4 * k, fill: C.coral }),
      ...[-1.3, 1.3].map(x =>
        shape('rect', o(x * k, -2.6 * k), { w: 0.35 * k, h: 1 * k, corner: 0.15 * k, fill: C.ink }),
      ),
    ],
    at,
  );

/** A friend's face in a coloured round: `kind` smile, grandma (grey bun) or child (a tuft). */
export function friend(at, k, ring, kind) {
  const skin = '#ffd9b3';
  const hair =
    kind === 'grandma'
      ? [
          disc(o(0, -2 * k), 0.8 * k, '#c9ccd6'),
          shape('ellipse', o(0, -1.2 * k), { w: 3.2 * k, h: 1.4 * k, fill: '#c9ccd6' }),
        ]
      : kind === 'child'
        ? [
            path([o(-0.4 * k, -1.5 * k), o(0, -2.4 * k), o(0.5 * k, -1.5 * k)], {
              smooth: 0.6,
              stroke: '#7a4a2a',
              width: 0.35 * k,
            }),
          ]
        : [];
  return group(
    [
      disc(o(0, 0), 2.4 * k, ring),
      ...hair,
      disc(o(0, 0.2 * k), 1.6 * k, skin),
      disc(o(-0.55 * k, -0.1 * k), 0.16 * k, C.ink),
      disc(o(0.55 * k, -0.1 * k), 0.16 * k, C.ink),
      path(arc(o(0, 0.4 * k), 0.7 * k, 20, 160, 10), { stroke: C.ink, width: 0.16 * k }),
    ],
    at,
  );
}
