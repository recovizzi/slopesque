// A book with real drawings (`@slopesque/book/fixtures`): « Pipo le petit nuage », its covers and pages drawn with the
// drawing's model — coloured paper, a sun, clouds, rain, hills, flowers, words — for what renders pages for real: the
// render pipeline's tests, the lab, the development build's example book, the end-to-end tests of the 3D preview.
// Its layers' ids are new on each call (the drawing's own); its book's ids and dates come from `createBook`.
import {
  makeShape,
  makeText,
  makeVector,
  newId,
  strokeOf,
  type DrawDocument,
  type Layer,
  type Path,
} from '@slopesque/draw';
import { createBook, type BookWithPages } from './create.js';
import { coverMarks, pageGeometry, spineSideOf, type Rect } from './formats.js';
import { px } from './units.js';
import type { BookShape } from './schema/format.js';
import type { Page } from './schema/page.js';

const STORY = [
  'Il était une fois, tout là-haut, un petit nuage qui s’appelait Pipo.',
  'Pipo était tout rond, tout doux, et un peu trop curieux.',
  'Un matin, il vit des fleurs qui avaient très soif.',
  '… et il fit tomber une pluie toute fine.',
  'Les fleurs ouvrirent leurs pétales et dirent merci.',
  'Le soleil revint, et Pipo s’endormit sur la colline.',
  'Le vent l’emporta vers d’autres jardins.',
  'Et toi, as-tu vu Pipo passer ce matin ?',
];
const PAPERS = ['#fff6e8ff', '#dff1ffff', '#eaf7e4ff', '#fff0f3ff'];

/** A sentence broken into lines of about `width` characters (a text layer breaks its lines only where told). */
const lines = (text: string, width: number) =>
  text
    .split(' ')
    .reduce<string[]>((out, word) => {
      const last = out.at(-1);
      if (last !== undefined && last.length + 1 + word.length <= width) out[out.length - 1] = `${last} ${word}`;
      else out.push(word);
      return out;
    }, [])
    .join('\n');

type Doc = DrawDocument;
const at = (r: Rect, u: number, v: number) => ({ x: px(r.x + r.w * u), y: px(r.y + r.h * v) });

function shape(
  doc: Doc,
  kind: 'rect' | 'ellipse' | 'star' | 'heart',
  w: number,
  h: number,
  fill: string,
  where: { x: number; y: number },
): Layer {
  const s = makeShape(doc, { shape: kind, w, h, strokeWidth: 0 }, where);
  return { ...s, fill, stroke: null };
}

function words(
  doc: Doc,
  text: string,
  size: number,
  where: { x: number; y: number },
  o: { font?: 'patrick' | 'fredoka' | 'lora'; colour?: string; width?: number } = {},
): Layer {
  const t = makeText(
    doc,
    { text, font: o.font ?? 'patrick', size, weight: 400, italic: false, align: 'center' },
    where,
  );
  return { ...t, fill: o.colour ?? '#3a3346ff', boxWidth: o.width ?? null };
}

function cloud(doc: Doc, c: { x: number; y: number }, k: number): Layer[] {
  const white = '#ffffffff';
  return [
    shape(doc, 'ellipse', 520 * k, 300 * k, white, { x: c.x, y: c.y + 40 * k }),
    shape(doc, 'ellipse', 300 * k, 280 * k, white, { x: c.x - 170 * k, y: c.y + 30 * k }),
    shape(doc, 'ellipse', 360 * k, 330 * k, white, { x: c.x + 60 * k, y: c.y - 60 * k }),
    shape(doc, 'ellipse', 34 * k, 44 * k, '#3a3346ff', { x: c.x - 60 * k, y: c.y + 20 * k }),
    shape(doc, 'ellipse', 34 * k, 44 * k, '#3a3346ff', { x: c.x + 60 * k, y: c.y + 20 * k }),
  ];
}

/** A page's drawing with these layers on this paper. */
const drawn = (page: Page, paper: string, layers: (doc: Doc) => Layer[]): Page => {
  const base = { ...page.draw, canvas: { ...page.draw.canvas, background: paper } };
  return { ...page, draw: { ...base, layers: layers(base) } };
};

function coverPage(page: Page, b: BookWithPages['book'], back: boolean): Page {
  const face = coverMarks(b.format, b.cover, back ? 'cover-back' : 'cover-front').board;
  return drawn(page, '#8fc8f2ff', doc => {
    if (back)
      return [
        ...cloud(doc, at(face, 0.5, 0.35), 0.7),
        words(doc, lines('Une histoire douce à lire le soir.', 24), 110, at(face, 0.5, 0.7), {
          width: px(face.w * 0.7),
        }),
      ];
    return [
      shape(doc, 'ellipse', px(70), px(70), '#ffd35cff', at(face, 0.8, 0.2)),
      ...cloud(doc, at(face, 0.45, 0.42), 1.4),
      words(doc, lines(b.title, 14), 230, at(face, 0.5, 0.72), {
        font: 'fredoka',
        colour: '#ffffffff',
        width: px(face.w * 0.85),
      }),
      words(doc, b.author, 120, at(face, 0.5, 0.86), { colour: '#24456bff' }),
    ];
  });
}

/** Lines (each from `a` to `b`, in the layer's own plane) of one colour and width, as one vector layer. */
function strokes(
  doc: Doc,
  segments: [number, number, number, number][],
  colour: string,
  width: number,
  where: { x: number; y: number },
): Layer {
  const node = (x: number, y: number) => ({ p: { x, y }, in: null, out: null, kind: 'corner' as const });
  const items: Path[] = segments.map(([x0, y0, x1, y1]) => ({
    id: newId(),
    subpaths: [{ nodes: [node(x0, y0), node(x1, y1)], closed: false }],
    fill: null,
    stroke: strokeOf(colour, width),
    rule: 'nonzero',
  }));
  return makeVector(doc, items, where);
}

function interiorPage(page: Page, b: BookWithPages['book'], n: number): Page {
  const g = pageGeometry(b.format, spineSideOf(n));
  const t = g.trim;
  const text = STORY[(n - 1) % STORY.length];
  const paper = PAPERS[(n - 1) % PAPERS.length];
  return drawn(page, paper, doc => {
    const label = words(doc, String(n), 70, at(t, n % 2 ? 0.92 : 0.08, 0.95), { colour: '#8a8296ff' });
    if (n % 2 === 1)
      return [
        words(doc, lines(text, 22), 140, at(t, 0.5, 0.45), { font: 'lora', width: px(t.w * 0.72) }),
        shape(doc, 'star', 160, 160, '#ffcf4dff', at(t, 0.85, 0.85)),
        label,
      ];
    const w = px(t.w);
    const drops = Array.from({ length: 12 }, (_, i): [number, number, number, number] => {
      const x = ((i % 6) - 2.5) * w * 0.11 + (i > 5 ? w * 0.05 : 0);
      const y = Math.floor(i / 6) * w * 0.09;
      return [x, y, x - 30, y + 110];
    });
    const stems = [0.15, 0.5, 0.85].map((u): [number, number, number, number] => [
      (u - 0.5) * w,
      0,
      (u - 0.5) * w,
      260,
    ]);
    return [
      shape(doc, 'rect', px(t.w + 6), px(t.h * 0.22), '#b9e3a5ff', at(t, 0.5, 0.95)),
      ...cloud(doc, at(t, 0.5, 0.25), 1.1).slice(0, 3),
      strokes(doc, drops, '#6aa8ebff', 16, at(t, 0.5, 0.45)),
      strokes(doc, stems, '#5bbf6aff', 18, at(t, 0.5, 0.84)),
      ...[0.15, 0.5, 0.85].map((u, i) =>
        shape(doc, 'ellipse', 150, 150, i % 2 ? '#ff9fb8ff' : '#ffd35cff', at(t, u, 0.79)),
      ),
      label,
    ];
  });
}

/** « Pipo le petit nuage » drawn, at this shape, with `interiorPages` pages (even, 4 at least). */
export function drawnBook(shape: BookShape = 'square', interiorPages = 8): BookWithPages {
  const made = createBook({ title: 'Pipo le petit nuage', author: 'Léa', shape, interiorPages });
  const { book } = made;
  const pages = made.pages.map((p, i) =>
    p.role === 'cover-front' || p.role === 'cover-back'
      ? coverPage(p, book, p.role === 'cover-back')
      : interiorPage(p, book, i),
  );
  return { book, pages };
}
