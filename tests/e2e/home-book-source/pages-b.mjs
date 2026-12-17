// The home book's pages 5 to 10 (the book's text): what enters a page, the sounds, the book coming to life,
// the bindings, the downloads, the sharing. Emoji of the text are drawn instead, as in pages-a.mjs.
import { brush, C, disc, dotted, path, shadow, shape } from './geo.mjs';
import {
  bindings,
  butterfly,
  calendar,
  door,
  elephant,
  envelope,
  fir,
  friend,
  note,
  printer,
  rainbow,
  reader,
  sheetFile,
  snowflake,
  strawberry,
} from './figures-b.mjs';
import { sheet } from './sheet.mjs';
import { PAGES } from './story.mjs';

const grass = (p, v = 0.95, h = 0.2) =>
  p.vector([shape('rect', p.at(0.5, v), { w: p.s(1.1), h: p.s(h), fill: C.meadow })], { name: 'Herbe' });

export function page5(book, page) {
  const p = sheet(book, page, 5, '#dff3ff');
  const w = p.s(1);
  p.main(PAGES[4], { frac: 0.28 });
  grass(p, 0.92, 0.3);
  p.vector(rainbow(p.at(0.5, 0.72), w * 0.05), { name: 'Arc-en-ciel' });
  const e = p.at(0.24, 0.82);
  p.vector(elephant(e, w * 0.034, -10), { name: 'Éléphant', effects: [shadow(1)] });
  const half = w * 0.155;
  p.vector(
    [
      shape('rect', e, { w: 2 * half, h: 1.6 * half, rot: -10, stroke: C.ink, width: w * 0.003 }),
      path(
        [
          { x: e.x + half * 0.28, y: e.y - half * 0.78 },
          { x: e.x + half * 0.4, y: e.y - half * 1.25 },
        ],
        { stroke: C.ink, width: w * 0.003 },
      ),
      disc({ x: e.x + half * 0.42, y: e.y - half * 1.35 }, w * 0.012, C.white, { stroke: C.ink, width: w * 0.003 }),
    ],
    { name: 'Poignée de rotation' },
  );
  p.vector(strawberry(p.at(0.74, 0.85), w * 0.03, 18), { name: 'Fraise', effects: [shadow(1)] });
  p.vector(
    [
      ...butterfly(p.at(0.8, 0.5), w * 0.022, 18),
      shape('star', p.at(0.18, 0.5), { w: w * 0.09, rot: 12, fill: C.sun }),
    ],
    { name: 'Papillon et étoile', effects: [shadow(0.8)] },
  );
  return p.done();
}

export function page6(book, page) {
  const p = sheet(book, page, 6, C.cream);
  const w = p.s(1);
  p.main(PAGES[5], { frac: 0.38 });
  grass(p, 0.96, 0.16);
  const k = w * 0.03;
  p.vector([...fir(p.at(0.13, 0.72), k), ...fir(p.at(0.36, 0.74), k * 0.9), ...fir(p.at(0.25, 0.68), k * 1.15)], {
    name: 'Forêt',
  });
  p.vector(
    [
      ...note(p.at(0.12, 0.52), w * 0.016),
      ...note(p.at(0.24, 0.48), w * 0.016, true),
      ...note(p.at(0.37, 0.52), w * 0.016),
      ...note(p.at(0.48, 0.47), w * 0.016, true),
    ],
    { name: 'Notes' },
  );
  p.vector(door(p.at(0.78, 0.71), w * 0.04), { name: 'Porte', effects: [shadow(1)] });
  p.text('toc toc !', p.at(0.6, 0.58), { size: w * 0.06, font: 'caveat', weight: 700, colour: C.coral, rot: -14 });
  return p.done();
}

export function page7(book, page) {
  const p = sheet(book, page, 7, C.night);
  const w = p.s(1);
  p.main(PAGES[6], { frac: 0.38 });
  p.vector(
    [
      ...[
        [0.1, 0.45, 0.02],
        [0.88, 0.48, 0.026],
        [0.14, 0.86, 0.018],
        [0.9, 0.9, 0.02],
        [0.28, 0.46, 0.012],
        [0.72, 0.46, 0.014],
      ].map(([u, v, r], i) => shape('star', p.at(u, v), { w: w * r * 2, rot: i * 9, fill: i % 2 ? C.sun : C.pale })),
      ...[
        [0.2, 0.62],
        [0.82, 0.7],
        [0.08, 0.72],
        [0.94, 0.62],
        [0.6, 0.95],
      ].map(([u, v]) => disc(p.at(u, v), w * 0.008, C.white)),
    ],
    { name: 'Étoiles et neige' },
  );
  p.vector([...snowflake(p.at(0.12, 0.6), w * 0.03), ...snowflake(p.at(0.88, 0.78), w * 0.026)], { name: 'Flocons' });
  const a = p.at(0.32, 0.5),
    fold = p.at(0.58, 0.5),
    right = p.at(0.7, 0.62),
    c = p.at(0.7, 0.9),
    d = p.at(0.32, 0.9);
  p.vector([path([a, fold, right, c, d], { closed: true, fill: C.cream })], {
    name: 'Page',
    effects: [shadow(2), { kind: 'gradient', from: '#fff8e7ff', to: '#e9dcbcff', angle: 45, radial: false }],
  });
  const lifted = p.at(0.63, 0.43);
  p.vector([path([fold, lifted, right], { closed: true, smooth: 0.3, fill: '#efe3c4' })], {
    name: 'Coin plié',
    effects: [shadow(1)],
  });
  p.ink(
    [
      brush([p.at(0.76, 0.62), p.at(0.74, 0.5), p.at(0.62, 0.42), p.at(0.5, 0.44)], C.sun, w * 0.008),
      brush([p.at(0.5, 0.44), p.at(0.53, 0.41)], C.sun, w * 0.008),
      brush([p.at(0.5, 0.44), p.at(0.53, 0.47)], C.sun, w * 0.008),
    ],
    { name: 'Mouvement' },
  );
  return p.done();
}

export function page8(book, page) {
  const p = sheet(book, page, 8, C.cream);
  const w = p.s(1);
  p.main(PAGES[7], { frac: 0.38 });
  const k = w * 0.038;
  const at = p.at(0.5, 0.68);
  p.vector(bindings(at, k), { name: 'Trois reliures', effects: [shadow(1.4)] });
  const label = (text, x) =>
    p.text(text, { x: at.x + x * k, y: at.y + 5.2 * k }, { size: w * 0.04, weight: 500, colour: C.ink });
  label('Relié', -6.8);
  label('Agrafé', 0);
  label('Dos collé', 6.2);
  return p.done();
}

export function page9(book, page) {
  const p = sheet(book, page, 9, C.cream);
  const w = p.s(1);
  p.main(PAGES[8], { frac: 0.4 });
  p.vector([shape('rect', p.at(0.5, 0.87), { w: w * 0.86, h: w * 0.018, corner: w * 0.009, fill: C.night })], {
    name: 'Étagère',
  });
  const k = w * 0.034;
  p.vector(sheetFile(p.at(0.2, 0.75), k), { name: 'Fichier', effects: [shadow(1)] });
  p.vector(reader(p.at(0.48, 0.73), k * 1.05), { name: 'Liseuse', effects: [shadow(1)] });
  p.vector(printer(p.at(0.78, 0.74), k), { name: 'Imprimante', effects: [shadow(1)] });
  return p.done();
}

export function page10(book, page) {
  const p = sheet(book, page, 10, C.cream);
  const w = p.s(1);
  p.main(PAGES[9], { frac: 0.38 });
  const k = w * 0.03;
  const env = p.at(0.2, 0.66);
  const friends = [
    [p.at(0.5, 0.87), C.sky, 'smile'],
    [p.at(0.68, 0.9), C.sun, 'grandma'],
    [p.at(0.86, 0.86), C.meadow, 'child'],
  ];
  p.ink(
    friends.flatMap(([at]) =>
      dotted([{ x: env.x + 2 * k, y: env.y + 2 * k }, at], C.coral, w * 0.006, { step: w * 0.025, dash: w * 0.01 }),
    ),
    { name: 'Fil' },
  );
  p.vector(envelope(env, k), { name: 'Enveloppe', effects: [shadow(1)] });
  const cal = p.at(0.78, 0.56);
  p.vector(calendar(cal, k * 1.1), { name: 'Calendrier', effects: [shadow(1)] });
  p.text('30', { x: cal.x, y: cal.y + 0.5 * k }, { size: w * 0.06, weight: 700, colour: C.ink }, { name: 'Trente' });
  p.vector(
    friends.flatMap(([at, ring, kind]) => friend(at, k * 1.05, ring, kind)),
    { name: 'Amis', effects: [shadow(0.8)] },
  );
  return p.done();
}
