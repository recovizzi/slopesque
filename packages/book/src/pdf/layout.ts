// The pages of the book's PDFs (spec F-191, F-192, F-193, T-261, T-262), planned before anything is rendered: each
// PDF page's size, its boxes, its flat colours, its marks, and the pictures it is made of — a page of the book, the
// spine or an endpaper — with where each goes. The web renders each picture for the PDF's target (`pdf-screen`, or
// `print`: render/targets.ts), in JPEG, and gives the page to the writer.
//   screen    a PDF page a page of the book at its finished size (a cover: its board's face); « planches »: the
//             spreads as the open book shows them (spreads.ts), the front cover alone first, page 1 facing the front
//             endpaper, the last page facing the back one, the back cover alone last
//   print     a PDF page an interior page: the picture of the `print` target — the finished page and its bleed on the
//             top, bottom and outer edges, none on the binding's side — is the BleedBox, the finished page the
//             TrimBox, and the MediaBox keeps room around for the trim marks when they are asked for
//   cover     a hard book's: one page, the printer's cover in one piece (cover/print-cover.ts), the spine's colour
//             under its band, its drawing on it at its own width (what passes it hides under the covers, drawn last),
//             the covers' whole surfaces on each side; the sheet is the TrimBox (the flaps are its bleed: no other),
//             and the MediaBox keeps room around for the fold marks when they are asked for. A soft book's
//             (cover/print-soft-cover.ts): two pages, the sheet's outer side [quatrième | dos | couverture] — each
//             cover's print picture, a perfect bound book's spine as a hard one's — and its inner side [2ᵉ | 3ᵉ de
//             couverture] — the garde edge to edge, cut at the fold or short of the glue —; the open spread the
//             TrimBox, its bleed on the four edges the BleedBox, and the MediaBox keeps room around for the trim marks
//             and the folds' marks when asked for
import { coverTemplate, type CoverPrintOptions } from '../cover/print-cover.js';
import { softCoverTemplate, type ClippedBox } from '../cover/print-soft-cover.js';
import {
  coverMarks,
  hasSpine,
  isSoft,
  pageGeometry,
  perfectSpineMm,
  sheetCount,
  spineSideOf,
  spineWidthMm,
  type Rect,
  type Size,
} from '../geometry.js';
import { printBoxMm } from '../render/targets.js';
import type { Book } from '../schema/book.js';
import { spreadsOf } from '../spreads.js';
import { foldMarks, MARK_ROOM_MM, trimMarks } from './marks.js';
import type { PdfPage } from './writer.js';

/** What a picture of a PDF page shows: a page of the book (its index in `book.pages`), the spine, an endpaper. */
export type PdfSource = { kind: 'page'; index: number } | { kind: 'spine' } | { kind: 'endpaper' };

/** A PDF page as planned: the writer's page, its pictures still to render (`clip`: only that part printed). */
export interface PlannedPage extends Omit<PdfPage, 'images'> {
  pictures: { source: PdfSource; box: Rect; clip?: Rect }[];
}

type BookShape = Pick<Book, 'format' | 'binding' | 'cover' | 'pages'>;

const isCover = (book: BookShape, index: number) => {
  const role = book.pages[index]?.role;
  return role === 'cover-front' || role === 'cover-back';
};
const page = (index: number): PdfSource => ({ kind: 'page', index });
const at = (x: number, y: number, s: Size): Rect => ({ x, y, w: s.w, h: s.h });
const shift = (r: Rect, d: number): Rect => ({ ...r, x: r.x + d, y: r.y + d });

/** The finished size of the page at `index`: a cover's face, else the page's cut. */
function finished(book: BookShape, index: number): Size {
  const role = book.pages[index]?.role;
  const s =
    role === 'cover-front' || role === 'cover-back' ? coverMarks(book.format, book, role).face : book.format.trimMm;
  return { w: s.w, h: s.h };
}

const alone = (book: BookShape, index: number): PlannedPage => {
  const size = finished(book, index);
  return { size, bleed: null, trim: null, pictures: [{ source: page(index), box: at(0, 0, size) }], marks: [] };
};

/** The screen PDF: a page a page of the book, or (`spreads`) the open book's spreads. */
export function screenPlan(book: BookShape, spreads: boolean): PlannedPage[] {
  if (!spreads) return book.pages.map((_, i) => alone(book, i));
  const trim = book.format.trimMm;
  return spreadsOf(book.pages).map(s => {
    const one = [s.left, s.right].find((i): i is number => i !== null && isCover(book, i));
    if (one !== undefined) return alone(book, one);
    const side = (index: number | null): PdfSource => (index === null ? { kind: 'endpaper' } : page(index));
    return {
      size: { w: 2 * trim.w, h: trim.h },
      bleed: null,
      trim: null,
      pictures: [
        { source: side(s.left), box: at(0, 0, trim) },
        { source: side(s.right), box: at(trim.w, 0, trim) },
      ],
      marks: [],
    };
  });
}

/** The interior page at `index` for the printer (`marks`: its trim marks, and their room). */
export function printPage(book: BookShape, index: number, marks: boolean): PlannedPage {
  const spine = spineSideOf(index);
  const box = printBoxMm(book.format, spine);
  const cut = pageGeometry(book.format, spine).trim;
  const room = marks ? MARK_ROOM_MM : 0;
  const bleed = { x: room, y: room, w: box.w, h: box.h };
  const trim = { x: room + cut.x - box.x, y: room + cut.y - box.y, w: cut.w, h: cut.h };
  return {
    size: { w: box.w + 2 * room, h: box.h + 2 * room },
    bleed,
    trim,
    pictures: [{ source: page(index), box: bleed }],
    marks: marks ? trimMarks(trim, bleed) : [],
  };
}

/** The printer's PDF: its interior pages, in order. */
export function printPlan(book: BookShape, marks: boolean): PlannedPage[] {
  return book.pages.flatMap((_, i) => (isCover(book, i) ? [] : [printPage(book, i, marks)]));
}

export interface CoverPlanOptions extends Omit<CoverPrintOptions, 'sheets'> {
  /** The spine's colour (`#rrggbb`): under its band, flaps or bleed included. */
  spineColor: string;
  /** The marks (a hard cover's folds; a soft cover's cut and its folds), and their room. */
  marks: boolean;
}

/** The printer's cover: a hard book's one page, a soft book's two (its sheet's outer then inner side). A hard cover
 *  reads the paper's thickness by sheet and the board's, a perfect bound one the paper's by page (`paperMm`); both the
 *  spine's colour. A stapled one reads none of them. */
export function coverPlan(book: BookShape, o: CoverPlanOptions): PlannedPage[] {
  return isSoft(book) ? softCoverPlan(book, o) : [hardCoverPage(book, o)];
}

/** A hard book's cover in one piece, its parts from the book's sheets and the printer's figures. */
function hardCoverPage(book: BookShape, o: CoverPlanOptions): PlannedPage {
  const interior = book.pages.filter((_, i) => !isCover(book, i)).length;
  const sheets = sheetCount(interior);
  const t = coverTemplate(book.format, book, { sheets, paperMm: o.paperMm, boardMm: o.boardMm });
  const room = o.marks ? MARK_ROOM_MM : 0;
  const sheet = { x: room, y: room, ...t.size };
  const drawn = spineWidthMm(sheets, book.cover);
  const face = shift(t.spineFace, room);
  const last = book.pages.length - 1;
  return {
    size: { w: t.size.w + 2 * room, h: t.size.h + 2 * room },
    bleed: sheet,
    trim: sheet,
    fills: [{ box: shift(t.spine, room), color: o.spineColor }],
    pictures: [
      { source: { kind: 'spine' }, box: { x: face.x + (face.w - drawn) / 2, y: face.y, w: drawn, h: face.h } },
      { source: page(last), box: shift(t.back, room) },
      { source: page(0), box: shift(t.front, room) },
    ],
    marks: o.marks
      ? foldMarks(
          t.folds.x.map(x => x + room),
          sheet,
          t.folds.y.map(y => y + room),
        )
      : [],
  };
}

/** A soft book's cover sheet: its outer side, then its inner side. A perfect bound one's spine band from the
 *  printer's paper, its colour under it, its drawing on it at its own width (what passes it hides under the covers). */
function softCoverPlan(book: BookShape, o: CoverPlanOptions): PlannedPage[] {
  const pages = book.pages.length - 2;
  const spine = hasSpine(book);
  const t = softCoverTemplate(book.format, spine ? perfectSpineMm(pages, o.paperMm) : 0);
  const room = o.marks ? MARK_ROOM_MM : 0;
  const bleed = { x: room, y: room, ...t.size };
  const trim = shift(t.trim, room);
  const side = (pictures: PlannedPage['pictures']): PlannedPage => ({
    size: { w: t.size.w + 2 * room, h: t.size.h + 2 * room },
    bleed,
    trim,
    pictures,
    marks: o.marks
      ? [
          ...trimMarks(trim, bleed),
          ...foldMarks(
            t.folds.map(x => x + room),
            bleed,
          ),
        ]
      : [],
  });
  const band = t.spine && shift(t.spine, room);
  const face = t.spineFace && shift(t.spineFace, room);
  const drawn = perfectSpineMm(pages);
  const covers = [
    { source: page(book.pages.length - 1), box: shift(t.back, room) },
    { source: page(0), box: shift(t.front, room) },
  ];
  const outer = side(
    face
      ? [{ source: { kind: 'spine' }, box: { ...face, x: face.x + (face.w - drawn) / 2, w: drawn } }, ...covers]
      : covers,
  );
  const garde = (c: ClippedBox) => ({
    source: { kind: 'endpaper' } as const,
    box: shift(c.box, room),
    clip: shift(c.clip, room),
  });
  return [
    band ? { ...outer, fills: [{ box: band, color: o.spineColor }] } : outer,
    side([garde(t.frontInside), garde(t.backInside)]),
  ];
}
