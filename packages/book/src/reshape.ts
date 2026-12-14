// « Dupliquer vers un autre format » (spec F-044, F-077): the book's copy at another shape, made again by the model.
// Its format is the new shape's in the same margin profile; each page's drawing goes to its new size in proportion
// (`reframe`: the layers' centres in proportion, their sizes kept), its pinned background covers the new page again
// (`coverBox`: the finished size and its bleed), its main text zone is laid again at the new margins (the same preset
// — narrow, normal, wide — when it was one, else normal), resized, its picture left to be made again (its key no
// longer matches). Its kept undo steps go (they are of the old size) and its content's fingerprint is to be computed
// again; every page is marked « à vérifier ». Locked layers are moved too, and stay locked: the reshaping is no gesture.
import {
  coverBox,
  pinnedBottom,
  reframe,
  resizeRich,
  setLocked,
  setTransform,
  type DrawDocument,
} from './draw-seam.js';
import { EMPTY_HASH } from './create.js';
import { makeFormat, pageSurfacePx } from './formats.js';
import { SHAPES, type BookFormat, type BookShape } from './schema/format.js';
import type { Book } from './schema/book.js';
import type { Page } from './schema/page.js';
import { mainZonePx, zoneMarginOf } from './text-page.js';

/** The skeleton and each page made again for the copy (the web's `Reshape`). */
export interface BookReshape {
  book(book: Book): Book;
  /** `book`: the copy's skeleton, already reshaped. */
  page(page: Page, book: Book): Page;
}

/** The skeleton at the new shape: its format, every page marked « à vérifier »; the same book at its own shape. */
export function reshapeBook(book: Book, shape: BookShape): Book {
  if (book.format.shape === shape) return book;
  return {
    ...book,
    format: makeFormat(shape, book.format.marginProfile),
    pages: book.pages.map(p => ({ ...p, review: true })),
  };
}

/** `change` applied to a layer as if it were not locked; its lock kept. */
function unlocked(doc: DrawDocument, id: string, change: (d: DrawDocument) => DrawDocument): DrawDocument {
  const locked = doc.layers.find(l => l.id === id)?.locked ?? false;
  const next = change(locked ? setLocked(doc, id, false) : doc);
  return locked ? setLocked(next, id, true) : next;
}

/** The format a page's drawing was made for: the shape whose surface it has, in this margin profile. */
function formatOf(page: Page, book: Book): BookFormat | null {
  const { width, height } = page.draw.canvas;
  for (const shape of SHAPES) {
    const f = makeFormat(shape, book.format.marginProfile);
    const s = pageSurfacePx(f, book.cover, page.role);
    if (s.w === width && s.h === height) return f;
  }
  return null;
}

/** The page's drawing at the copy's format (`book`: the reshaped skeleton). */
export function reshapePage(page: Page, book: Book): Page {
  const size = pageSurfacePx(book.format, book.cover, page.role);
  const c = page.draw.canvas;
  if (c.width === size.w && c.height === size.h) return page;
  const before = formatOf(page, book);
  let doc = reframe(page.draw, { width: size.w, height: size.h }, 'proportional');
  const bg = doc.layers.find(pinnedBottom);
  if (bg) doc = unlocked(doc, bg.id, d => coverBox(d, bg.id, { x: 0, y: 0, w: size.w, h: size.h }));
  const number = book.pages.findIndex(r => r.id === page.id);
  const main = doc.layers.find(l => l.id === page.mainText);
  if (main?.kind === 'rich' && number > 0 && page.role !== 'cover-back') {
    const margin = (before && zoneMarginOf(before, number, { w: main.w, h: main.h })) ?? 'normal';
    const z = mainZonePx(book.format, number, margin);
    doc = unlocked(doc, main.id, d => setTransform(resizeRich(d, main.id, z), main.id, { x: z.x, y: z.y }));
  }
  return { ...page, draw: doc, history: null, contentHash: EMPTY_HASH };
}

/** What « Dupliquer vers un autre format » gives the store for this shape. */
export const reshapeTo = (shape: BookShape): BookReshape => ({
  book: b => reshapeBook(b, shape),
  page: reshapePage,
});
