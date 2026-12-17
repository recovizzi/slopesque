// A page of the home book as the studio would make it: its paper, then its layers from the bottom up — vectors (the
// Dessin's shapes and paths), the brush's strokes, texts, and the « Page texte » main text (a rich layer in the main
// zone, locked, important for the print, as « Faire de cette page une page texte » lays it). Coordinates: `at(u, v)`
// places a point by fractions of the finished page (a cover: its face), `s(f)` a length as a fraction of its width.
import { asRichDoc, coverMarks, MAX_PAGE_LAYERS, mainZonePx, pageGeometry, px, spineSideOf } from '@slopesque/book';
import { makeInk, makeRich, makeText, makeVector } from '@slopesque/draw';
import { rgba } from './geo.mjs';

/** The page `page` of `book` (interior number `number`; 0 for a cover) on `paper` (`#rrggbb`). */
export function sheet(book, page, number, paper) {
  const doc0 = page.draw;
  let doc = { ...doc0, canvas: { ...doc0.canvas, background: rgba(paper) } };
  const centre = { x: doc.canvas.width / 2, y: doc.canvas.height / 2 };
  const cover = page.role === 'cover-front' || page.role === 'cover-back';
  const box = cover
    ? coverMarks(book.format, book, page.role).face
    : pageGeometry(book.format, spineSideOf(number)).trim;
  const trim = { x: px(box.x), y: px(box.y), w: px(box.w), h: px(box.h) };
  let main = null;
  const add = (layer, o = {}) => {
    const named = { ...layer, name: o.name ?? layer.name, effects: o.effects ?? [], opacity: o.opacity ?? 1 };
    doc = { ...doc, layers: [...doc.layers, named] };
    return named;
  };
  const shift = p => ({ x: p.x - centre.x, y: p.y - centre.y });
  return {
    trim,
    at: (u, v) => ({ x: trim.x + trim.w * u, y: trim.y + trim.h * v }),
    s: f => trim.w * f,
    /** Paths in canvas pixels, as one vector layer. */
    vector(paths, o) {
      const local = paths.map(p => ({
        ...p,
        subpaths: p.subpaths.map(sp => ({ ...sp, nodes: sp.nodes.map(n => ({ ...n, p: shift(n.p) })) })),
      }));
      return add(makeVector(doc, local, centre), o);
    },
    /** Brush strokes in canvas pixels, as one ink layer. */
    ink(strokes, o) {
      const local = strokes.map(k => ({ ...k, pts: k.pts.map((v, i) => v - (i % 2 ? centre.y : centre.x)) }));
      return add({ ...makeInk(doc, centre), strokes: local }, o);
    },
    /** A text of the Dessin (`size` in canvas pixels). */
    text(text, where, { size, font = 'fredoka', weight = 600, colour, rot = 0, align = 'center', width = null }, o) {
      const t = makeText(doc, { text, font, size, weight, italic: false, align }, { ...where, rotation: rot });
      return add({ ...t, fill: rgba(colour), boxWidth: width, lineHeight: 1.1 }, o);
    },
    /** The page's main text: a band of the main zone, `top` or `bottom`, `frac` of its height. */
    main(bookDoc, { place = 'top', frac = 0.3, valign = place === 'top' ? 'top' : 'bottom' }) {
      const z = mainZonePx(book.format, number, 'normal');
      const h = Math.round(z.h * frac);
      const y = place === 'top' ? z.y - z.h / 2 + h / 2 : z.y + z.h / 2 - h / 2;
      const layer = makeRich(doc, { w: z.w, h, doc: asRichDoc(bookDoc), valign }, { x: z.x, y });
      main = add({ ...layer, locked: true }, { name: 'Texte' });
      return main;
    },
    done() {
      if (doc.layers.length > MAX_PAGE_LAYERS)
        throw new Error(`${page.name}: ${doc.layers.length} layers, ${MAX_PAGE_LAYERS} at most`);
      return main
        ? { ...page, draw: doc, mainText: main.id, important: [main.id] }
        : { ...page, draw: doc, mainText: null, important: [] };
    },
  };
}
