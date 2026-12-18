// The book's binding (spec D-17, F-040b, F-065b, F-069c): « Relié », a hard cover (boards, overhang, spine); « Non
// relié (agrafé) », a soft cover saddle stitched like a magazine's; « Dos carré collé », a soft cover glued on a square
// spine. Changing between a hard and a soft cover lays the two covers' drawings on the other surface — a hard cover's
// board and wraps, a soft one's page and its bleed —, every layer moved alike so that each keeps its place against the
// finished page's top edge and its spine's edge: what falls outside stays in the drawing, veiled, and binding the book
// back gives the same drawings (the two soft bindings have the same covers). The pinned background (« Remplir la
// page ») covers the new surface again. A stapled book's signatures — a sheet folded into four pages — hold four pages
// each: its interior pages are a multiple of four, a rule the print check states and one gesture fixes (blank pages at
// the end); a thick one prints badly.
import { coverBox, pinnedBottom, reframe } from './draw-seam.js';
import {
  coverMarks,
  coverSpineSide,
  isCover,
  isSoft,
  isStapled,
  pageSurfacePx,
  type Casing,
  type CoverRole,
  type Rect,
} from './geometry.js';
import { interiorOf } from './book-rules.js';
import { insertBlank, type StructureChange, type StructureOptions } from './structure.js';
import type { Book } from './schema/book.js';
import type { Binding } from './schema/format.js';
import type { Page } from './schema/page.js';
import { unlocked } from './page/text.js';
import { px } from './units.js';

/** The pages a saddle stitched signature holds. */
export const SIGNATURE_PAGES = 4;
/** Past this many interior pages, a stapled book is too thick to print well (a printer offers a glued spine). */
export const SADDLE_MAX_PAGES = 64;

const finishOf = (b: Binding) => (b.kind === 'hardcover' ? null : b.finish);

export const sameBinding = (a: Binding, b: Binding): boolean => a.kind === b.kind && finishOf(a) === finishOf(b);

/** The interior pages a stapled book lacks to fill its signatures (0: none, or another binding). */
export function pagesToFill(book: Pick<Book, 'binding' | 'pages'>): number {
  if (!isStapled(book)) return 0;
  const n = interiorOf(book.pages).length;
  return (SIGNATURE_PAGES - (n % SIGNATURE_PAGES)) % SIGNATURE_PAGES;
}

/** « Ajouter 2 pages »: the blank interior pages a stapled book lacks, at its end, in one change (none: the same book). */
export function fillSheets(book: Book, o: StructureOptions = {}): StructureChange {
  let c: StructureChange = { book, added: [], removed: [] };
  for (let n = pagesToFill(book); n > 0; n--) {
    const r = insertBlank(c.book, c.book.pages.length - 1, o);
    const gone = new Set(r.removed);
    const kept = c.added.filter(p => !gone.has(p.id));
    const removed = [...c.removed, ...r.removed.filter(id => !c.added.some(p => p.id === id))];
    c = { book: r.book, added: [...kept, ...r.added], removed };
  }
  return c;
}

/** A stapled book too thick to staple well. */
export const tooThickToStaple = (book: Pick<Book, 'binding' | 'pages'>): boolean =>
  isStapled(book) && interiorOf(book.pages).length > SADDLE_MAX_PAGES;

/** The finished page on a cover's drawing (mm): a hard cover's page is flush with the board's spine side, the
 *  overhang on its three other edges; a soft cover's is its cut. */
function pageOnCover(book: Pick<Book, 'format'>, casing: Casing, role: CoverRole): Rect {
  const m = coverMarks(book.format, casing, role);
  if (isSoft(casing)) return m.face;
  const o = casing.cover.overhangMm;
  const { w, h } = book.format.trimMm;
  return { x: role === 'cover-front' ? m.face.x : m.face.x + o, y: m.face.y + o, w, h };
}

/** The point a cover's layers keep their place against (mm): the finished page's top corner on the spine's side. */
function anchor(book: Pick<Book, 'format'>, casing: Casing, role: CoverRole) {
  const r = pageOnCover(book, casing, role);
  return { x: coverSpineSide(role) === 'left' ? r.x : r.x + r.w, y: r.y };
}

/** A shift in whole pixels, rounded alike both ways (so that binding back gives the drawing again). */
const whole = (mm: number) => Math.sign(mm) * Math.round(Math.abs(px(mm)));

/** The page of `book` with its drawing laid for `binding`: a cover's on the other surface (its kept undo steps gone,
 *  they are of the old size); an interior page, or the same surface, as it is. */
export function rebindPage(page: Page, book: Pick<Book, 'format' | 'binding' | 'cover'>, binding: Binding): Page {
  const { role } = page;
  if (!isCover(role)) return page;
  const to: Casing = { binding, cover: book.cover };
  const size = pageSurfacePx(book.format, to, role);
  const c = page.draw.canvas;
  if (c.width === size.w && c.height === size.h) return page;
  const a = anchor(book, book, role),
    b = anchor(book, to, role);
  let draw = reframe(page.draw, { width: size.w, height: size.h }, { dx: whole(b.x - a.x), dy: whole(b.y - a.y) });
  const bg = draw.layers.find(pinnedBottom);
  if (bg) draw = unlocked(draw, bg.id, d => coverBox(d, bg.id, { x: 0, y: 0, w: size.w, h: size.h }));
  return { ...page, draw, history: null };
}

/** The covers' surface changes between these bindings: a hard cover's board, a soft one's page (both soft
 *  bindings have the same covers). */
export const coversMove = (from: Binding, to: Binding): boolean => isSoft(from) !== isSoft(to);

/** The skeleton bound with `binding`: its two covers « à vérifier » when their surface changes (the same book when
 *  nothing changes; a finish alone, or one soft binding for the other, changes nothing on the pages). */
export function rebindBook(book: Book, binding: Binding): Book {
  if (sameBinding(book.binding, binding)) return book;
  const moved = coversMove(book.binding, binding);
  const pages = moved ? book.pages.map(p => (isCover(p.role) ? { ...p, review: true } : p)) : book.pages;
  return { ...book, binding, pages };
}
