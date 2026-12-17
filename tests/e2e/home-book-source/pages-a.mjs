// The home book's covers and pages 1 to 4 (the book's text): each page its paper, its drawing in a few layers
// (ten at most, as a page holds) and its main text. Emoji of the text are drawn instead (decorations only: a drawing
// renders the same on every machine).
import { arc, brush, C, dotted, shadow, shape } from './geo.mjs';
import { cat, house, notepad, openBook, pencil, sparks, sun, tree } from './figures-a.mjs';
import { sheet } from './sheet.mjs';
import { BACK, PAGES, SUBTITLE, TITLE } from './story.mjs';

export function frontCover(book, page) {
  const p = sheet(book, page, 0, C.night);
  const w = p.s(1);
  p.text(TITLE, p.at(0.5, 0.2), { size: w * 0.105, colour: C.cream, width: w * 0.9 }, { name: 'Titre' });
  p.text(
    SUBTITLE,
    p.at(0.5, 0.33),
    { size: w * 0.042, weight: 500, colour: C.pale, width: w * 0.8 },
    { name: 'Sous-titre' },
  );
  p.vector(sparks(p.at(0.47, 0.56), w * 0.018), { name: 'Étincelles' });
  p.vector(openBook(p.at(0.47, 0.73), w * 0.04), { name: 'Livre', effects: [shadow(2)] });
  p.vector(pencil(p.at(0.82, 0.66), w * 0.022, -40), { name: 'Crayon', effects: [shadow(1)] });
  return p.done();
}

export function page1(book, page) {
  const p = sheet(book, page, 1, C.cream);
  const w = p.s(1);
  p.main(PAGES[0], { frac: 0.26 });
  const c = p.at(0.5, 0.52);
  const r = w * 0.11;
  const hook = [...arc(c, r, 200, 420, 18), { x: c.x + r * 0.05, y: c.y + r * 1.25 }, { x: c.x, y: c.y + r * 1.9 }];
  p.ink(
    [
      ...dotted(hook, '#c3c7d4', w * 0.012, { step: w * 0.03, dash: w * 0.012 }),
      brush([{ x: c.x, y: c.y + r * 2.5 }], '#c3c7d4', w * 0.022),
    ],
    { name: 'Point d’interrogation' },
  );
  p.vector(pencil(p.at(0.84, 0.84), w * 0.016, -35), { name: 'Crayon', effects: [shadow(0.6)] });
  return p.done();
}

export function page2(book, page) {
  const p = sheet(book, page, 2, C.cream);
  const w = p.s(1);
  p.main(PAGES[1], { frac: 0.3 });
  p.vector([shape('rect', p.at(0.5, 0.95), { w: w * 1.1, h: w * 0.2, fill: C.meadow })], { name: 'Herbe' });
  const s = p.at(0.2, 0.5);
  p.vector(sun(s, w * 0.075), { name: 'Soleil' });
  p.ink(
    Array.from({ length: 9 }, (_, i) => {
      const a = (i * 40 * Math.PI) / 180;
      const at = f => ({ x: s.x + Math.cos(a) * w * f, y: s.y + Math.sin(a) * w * f });
      return brush([at(0.1), at(0.125), at(0.15)], C.sun, w * 0.012);
    }),
    { name: 'Rayons' },
  );
  const k = w * 0.042;
  const h = p.at(0.6, 0.7);
  p.vector(house(h, k), { name: 'Maison', effects: [shadow(1)] });
  p.vector(cat({ x: h.x - k * 0.2, y: h.y - k * 5.4 }, k * 0.42), { name: 'Chat' });
  return p.done();
}

/** A sheet of tracing paper, its contents drawn on it. */
const tracing = (p, at, tint, contents) => [
  shape('rect', at, {
    w: p.s(0.42),
    h: p.s(0.3),
    corner: p.s(0.03),
    fill: tint,
    stroke: '#ffffffcc',
    width: p.s(0.004),
  }),
  ...contents,
];

export function page3(book, page) {
  const p = sheet(book, page, 3, C.cream);
  const w = p.s(1);
  p.main(PAGES[2], { frac: 0.34 });
  const a = p.at(0.31, 0.5),
    b = p.at(0.5, 0.64),
    c = p.at(0.69, 0.78);
  p.vector(tracing(p, a, '#8fd3ffb3', sun({ x: a.x - w * 0.08, y: a.y - w * 0.03 }, w * 0.05)), {
    name: 'Calque du soleil',
    effects: [shadow(1)],
  });
  p.vector(tracing(p, b, '#fff1cfcc', house({ x: b.x, y: b.y + w * 0.02 }, w * 0.018)), {
    name: 'Calque de la maison',
    effects: [shadow(1)],
  });
  p.vector(
    tracing(p, c, '#e3f5d8cc', [
      ...tree({ x: c.x + w * 0.1, y: c.y - w * 0.01 }, w * 0.018),
      ...cat({ x: c.x - w * 0.07, y: c.y + w * 0.06 }, w * 0.016),
    ]),
    { name: 'Calque du chat', effects: [shadow(1)] },
  );
  const from = { x: c.x - w * 0.12, y: c.y + w * 0.02 },
    to = { x: b.x - w * 0.12, y: b.y - w * 0.07 };
  const mid = { x: from.x - w * 0.16, y: (from.y + to.y) / 2 };
  p.ink(
    [
      brush([from, mid, to], C.coral, w * 0.008),
      brush([to, { x: to.x + w * 0.035, y: to.y + w * 0.005 }], C.coral, w * 0.008),
      brush([to, { x: to.x + w * 0.012, y: to.y + w * 0.035 }], C.coral, w * 0.008),
    ],
    { name: 'Flèche' },
  );
  return p.done();
}

export function page4(book, page) {
  const p = sheet(book, page, 4, C.cream);
  const w = p.s(1);
  const t = p.main(PAGES[3], { frac: 0.5, valign: 'center' });
  const x0 = t.t.x - t.w / 2,
    y0 = t.t.y - t.h / 2,
    x1 = t.t.x + t.w / 2,
    y1 = t.t.y + t.h / 2;
  const frame = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
    { x: x0, y: y0 },
  ];
  p.ink(dotted(frame, C.sky, w * 0.006, { step: w * 0.022, dash: w * 0.011 }), { name: 'Cadre' });
  p.vector(
    [x0, x1].flatMap(x =>
      [y0, y1].map(y => shape('rect', { x, y }, { w: w * 0.022, fill: C.white, stroke: C.sky, width: w * 0.004 })),
    ),
    { name: 'Poignées' },
  );
  p.vector(notepad(p.at(0.8, 0.84), w * 0.022, 8), { name: 'Bloc-notes', effects: [shadow(1)] });
  p.vector(pencil(p.at(0.62, 0.88), w * 0.014, -20), { name: 'Crayon', effects: [shadow(0.6)] });
  return p.done();
}

export function backCover(book, page) {
  const p = sheet(book, page, 0, C.night);
  const w = p.s(1);
  p.text(BACK.slice(0, 2).join('\n'), p.at(0.5, 0.2), { size: w * 0.055, colour: C.cream, width: w * 0.85 });
  const v = p.at(0.5, 0.54);
  const k = w * 0.02;
  p.vector(
    [
      shape('rect', v, { w: w * 0.46, h: w * 0.34, corner: w * 0.03, fill: C.cream }),
      shape('rect', { x: v.x, y: v.y + w * 0.13 }, { w: w * 0.46, h: w * 0.08, corner: w * 0.03, fill: C.meadow }),
      ...sun({ x: v.x - w * 0.15, y: v.y - w * 0.09 }, w * 0.035),
      ...house({ x: v.x + w * 0.04, y: v.y + w * 0.04 }, k),
      ...cat({ x: v.x + w * 0.035, y: v.y - w * 0.072 }, k * 0.42),
    ],
    { name: 'Vignette', effects: [shadow(2)] },
  );
  p.vector(
    [
      [0.18, 0.45, 0.022],
      [0.82, 0.4, 0.03],
      [0.8, 0.7, 0.018],
      [0.2, 0.72, 0.026],
      [0.3, 0.33, 0.014],
      [0.7, 0.3, 0.016],
    ].map(([u, vv, r], i) => shape('star', p.at(u, vv), { w: w * r * 2, rot: i * 11, fill: i % 2 ? C.sun : C.pale })),
    { name: 'Étoiles' },
  );
  p.text(BACK[2], p.at(0.5, 0.84), { size: w * 0.058, colour: C.sun, width: w * 0.85 }, { name: 'Question' });
  return p.done();
}
