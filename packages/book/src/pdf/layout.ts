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
//   cover     one page: the printer's cover in one piece (cover/print-cover.ts), the spine's colour under its band,
//             its drawing on it at its own width (what passes it hides under the covers, drawn last), the covers'
//             whole surfaces on each side; the sheet is the TrimBox (the flaps are its bleed: no other), and the
//             MediaBox keeps room around for the fold marks when they are asked for
import { coverTemplate, type CoverPrintOptions } from '../cover/print-cover.js';
import { coverMarks, pageGeometry, sheetCount, spineSideOf, spineWidthMm, type Rect, type Size } from '../formats.js';
import { printBoxMm } from '../render/targets.js';
import type { Book } from '../schema/book.js';
import { spreadsOf } from '../spreads.js';
import { foldMarks, MARK_ROOM_MM, trimMarks } from './marks.js';
import type { PdfPage } from './writer.js';

/** What a picture of a PDF page shows: a page of the book (its index in `book.pages`), the spine, an endpaper. */
export type PdfSource = { kind: 'page'; index: number } | { kind: 'spine' } | { kind: 'endpaper' };

/** A PDF page as planned: the writer's page, its pictures still to render. */
export interface PlannedPage extends Omit<PdfPage, 'images'> {
  pictures: { source: PdfSource; box: Rect }[];
}

type BookShape = Pick<Book, 'format' | 'cover' | 'pages'>;

const isCover = (book: BookShape, index: number) => {
  const role = book.pages[index]?.role;
  return role === 'cover-front' || role === 'cover-back';
};
const page = (index: number): PdfSource => ({ kind: 'page', index });
const at = (x: number, y: number, s: Size): Rect => ({ x, y, w: s.w, h: s.h });
const shift = (r: Rect, d: number): Rect => ({ ...r, x: r.x + d, y: r.y + d });

/** The finished size of the page at `index`: a cover's board's face, else the page's cut. */
function finished(book: BookShape, index: number): Size {
  const role = book.pages[index]?.role;
  const s =
    role === 'cover-front' || role === 'cover-back'
      ? coverMarks(book.format, book.cover, role).board
      : book.format.trimMm;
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
  /** The spine's colour (`#rrggbb`): under its band, flaps included. */
  spineColor: string;
  /** The fold marks, and their room. */
  marks: boolean;
}

/** The printer's cover: one page, its parts from the book's sheets and the printer's figures. */
export function coverPlan(book: BookShape, o: CoverPlanOptions): PlannedPage {
  const interior = book.pages.filter((_, i) => !isCover(book, i)).length;
  const sheets = sheetCount(interior);
  const t = coverTemplate(book.format, book.cover, { sheets, paperMm: o.paperMm, boardMm: o.boardMm });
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
