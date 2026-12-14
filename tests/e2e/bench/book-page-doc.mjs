// The busy page of bench/book-page.mjs: a square drawing document of `side` px with what a page of the book holds — ink
// strokes, shapes, texts in several fonts, vectors — different for each `seed` (ten pages in a row are not one cached
// picture).
import { emptyDocument, FULL_PROFILE, makeInk, makeShape, makeText, makeVector, newId } from '@slopesque/draw';

const rand = seed => {
  let s = seed * 2654435761 + 1;
  return () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32;
};

const FONTS = ['inter', 'caveat', 'lora', 'marker', 'fredoka', 'bebas'];
const HUES = ['#e5484dff', '#30a46cff', '#3d7dffff', '#ffc83dff', '#8e4ec6ff', '#1d1d1fff'];

/** An ink layer of `n` wavy strokes of 40 points, over the page. */
function ink(doc, rnd, side, n) {
  const strokes = Array.from({ length: n }, () => {
    const x = rnd() * side;
    const y = rnd() * side;
    const a = rnd() * 6;
    return {
      id: newId(),
      pts: Array.from({ length: 40 }, (_, k) => [
        x + k * 9 * Math.cos(a),
        y + k * 9 * Math.sin(a) + Math.sin(k / 3) * 14,
      ]).flat(),
      size: 4 + rnd() * 14,
      colour: HUES[Math.floor(rnd() * HUES.length)],
      smoothing: 0.5,
      thinning: 0.4,
    };
  });
  return { ...makeInk(doc, { x: 0, y: 0 }), strokes, name: 'Encre' };
}

const polygon = (n, r, fill) => ({
  id: newId(),
  subpaths: [
    {
      nodes: Array.from({ length: n }, (_, i) => {
        const a = (i * 2 * Math.PI) / n;
        return { p: { x: r * Math.cos(a), y: r * Math.sin(a) }, in: null, out: null, kind: 'corner' };
      }),
      closed: true,
    },
  ],
  fill,
  stroke: null,
  rule: 'nonzero',
});

/** The busy page: 5 ink layers of 60 strokes, 40 shapes, 12 texts, 20 vectors. */
export function busyPage({ side = 2622, seed = 0 } = {}) {
  const rnd = rand(seed + 1);
  const doc = { ...emptyDocument({ format: 'square', background: '#f4ecdcff', animated: false }, FULL_PROFILE) };
  doc.canvas = { ...doc.canvas, width: side, height: side };
  const at = () => ({ x: 100 + rnd() * (side - 200), y: 100 + rnd() * (side - 200) });
  const pick = list => list[Math.floor(rnd() * list.length)];
  const layers = [];
  for (let i = 0; i < 5; i++) layers.push(ink(doc, rnd, side, 60));
  for (let i = 0; i < 40; i++) {
    const w = 80 + rnd() * 300;
    layers.push({
      ...makeShape(doc, { shape: pick(['star', 'ellipse', 'rect']), w, h: w, strokeWidth: 3 }, at()),
      fill: pick(HUES),
    });
  }
  for (let i = 0; i < 12; i++) {
    layers.push(
      makeText(
        doc,
        {
          text: `Il était une fois ${i}`,
          font: pick(FONTS),
          size: 60 + rnd() * 90,
          weight: 700,
          italic: false,
          align: 'left',
        },
        at(),
      ),
    );
  }
  for (let i = 0; i < 20; i++) layers.push(makeVector(doc, [polygon(3 + (i % 6), 60 + rnd() * 160, pick(HUES))], at()));
  return { ...doc, layers };
}
