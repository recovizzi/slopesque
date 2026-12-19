// The book's structure (spec F-053, F-061, F-065, F-066; invariant 1): pages inserted, duplicated, removed and
// moved between the covers, which never move; the interior always an even number of pages — a blank page (`filler`)
// added at the end when it would be odd, taken away when a page comes; default names (« Page 3 ») following their
// place. Pure: a change gives the new skeleton and the pages to write or forget; the studio keeps its history.
import { blankPage, EMPTY_HASH } from './create.js';
import { isCover } from './geometry.js';
import { newUlid, type Ulid } from './ids.js';
import type { Book } from './schema/book.js';
import type { Page, PageRef } from './schema/page.js';

export interface StructureChange {
  book: Book;
  /** New pages (an inserted one, a copy, a blank page added): their files to write. */
  added: Page[];
  /** Pages no longer in the book (a removed one, a blank page taken away). */
  removed: string[];
}

export interface StructureOptions {
  now?: Date;
  newId?: () => Ulid;
}

const DEFAULT_NAME = /^Page \d+$/;
const FILLER_NAME = 'Page blanche';

/** The ref of a page as the skeleton keeps it. */
export const refOf = (page: Page): PageRef => ({
  id: page.id,
  name: page.name,
  role: page.role,
  thumbHash: EMPTY_HASH,
  updatedAt: page.updatedAt,
  printAlerts: { warn: 0, danger: 0 },
  review: false,
});

/** Default names follow their place (« Page 3 » at 3), a name given stays; a blank page is « Page blanche ». */
function renumber(pages: readonly PageRef[]): PageRef[] {
  return pages.map((p, i) => {
    if (p.role !== 'interior') return p;
    const name = `Page ${i}`;
    return (DEFAULT_NAME.test(p.name) || p.name === FILLER_NAME) && p.name !== name ? { ...p, name } : p;
  });
}

/** The interior made even: a blank page at its end taken away, or one added. */
function balance(book: Book, pages: PageRef[], o: Required<StructureOptions>): StructureChange {
  const interior = pages.length - 2;
  const added: Page[] = [];
  const removed: string[] = [];
  if (interior % 2 !== 0) {
    const last = pages[pages.length - 2];
    if (last?.role === 'filler') {
      pages.splice(pages.length - 2, 1);
      removed.push(last.id);
    } else {
      const ref = { id: o.newId(), name: FILLER_NAME, role: 'filler' as const };
      const page = blankPage(book.format, book, ref, o.now.toISOString());
      added.push(page);
      pages.splice(pages.length - 1, 0, refOf(page));
    }
  }
  const next = renumber(pages);
  const ids = new Set(next.map(p => p.id));
  const lastEdited = ids.has(book.lastEditedPageId) ? book.lastEditedPageId : (next[1] ?? next[0]).id;
  return { book: { ...book, pages: next, lastEditedPageId: lastEdited }, added, removed };
}

const opts = (o: StructureOptions): Required<StructureOptions> => ({
  now: o.now ?? new Date(),
  newId: o.newId ?? (() => newUlid()),
});

/** Where an interior page may go: between the covers, before a blank page added at the end. */
function interiorSlot(pages: readonly PageRef[], at: number): number {
  const filler = pages[pages.length - 2]?.role === 'filler' ? 1 : 0;
  return Math.max(1, Math.min(at, pages.length - 1 - filler));
}

/** `page` (a new interior page) put at `at` in the book. */
export function insertPage(book: Book, at: number, page: Page, o: StructureOptions = {}): StructureChange {
  const pages = book.pages.slice();
  const p: Page = { ...page, role: 'interior' };
  pages.splice(interiorSlot(pages, at), 0, refOf(p));
  const r = balance(book, pages, opts(o));
  return { ...r, added: [p, ...r.added] };
}

/** A new blank interior page put at `at`. */
export function insertBlank(book: Book, at: number, o: StructureOptions = {}): StructureChange {
  const { now, newId } = opts(o);
  const page = blankPage(book.format, book, { id: newId(), name: `Page ${at}`, role: 'interior' }, now.toISOString());
  return insertPage(book, at, page, { now, newId });
}

/** The page may be copied: not a cover (a blank page added at the end is copied as a page like the others). */
const copyable = (ref: PageRef | undefined): ref is PageRef => !!ref && !isCover(ref.role);

/** The page at `index` may be taken out: not a cover. */
const removable = (book: Book, index: number): boolean =>
  index > 0 && index < book.pages.length - 1 && !!book.pages[index];

/** The page at `from` may be moved: an interior page, not the blank page kept last. */
const movable = (book: Book, from: number): boolean => removable(book, from) && book.pages[from].role !== 'filler';

/** What may be done to the page at `index`: moved by a drag, copied, removed, a page inserted before or after it. */
export interface PageAbilities {
  move: boolean;
  duplicate: boolean;
  remove: boolean;
  insertBefore: boolean;
  insertAfter: boolean;
}

export function pageCan(book: Pick<Book, 'pages'>, index: number): PageAbilities {
  const ref = book.pages[index];
  const last = book.pages.length - 1;
  return {
    move: movable(book as Book, index),
    duplicate: copyable(ref),
    remove: removable(book as Book, index),
    insertBefore: !!ref && index > 0,
    insertAfter: !!ref && index < last,
  };
}

/** A copy of the page `page` (at `index`) put right after it; a cover is not copied. */
export function duplicatePage(book: Book, index: number, page: Page, o: StructureOptions = {}): StructureChange {
  const ref = book.pages[index];
  if (!copyable(ref)) return { book, added: [], removed: [] };
  const { now, newId } = opts(o);
  const name = DEFAULT_NAME.test(ref.name) || ref.role === 'filler' ? `Page ${index + 1}` : `${ref.name} (copie)`;
  const copy: Page = { ...page, id: newId(), name: name.slice(0, 120), updatedAt: now.toISOString() };
  return insertPage(book, index + 1, copy, { now, newId });
}

/** The interior page at `index` taken out (a cover stays). */
export function removePage(book: Book, index: number, o: StructureOptions = {}): StructureChange {
  const ref = book.pages[index];
  if (!ref || !removable(book, index)) return { book, added: [], removed: [] };
  const pages = book.pages.slice();
  pages.splice(index, 1);
  const r = balance(book, pages, opts(o));
  return { ...r, removed: [ref.id, ...r.removed] };
}

/** The interior page at `from` moved to `to` (both between the covers; a blank page stays last). */
export function movePage(book: Book, from: number, to: number): Book {
  const ref = book.pages[from];
  if (!ref || !movable(book, from)) return book;
  const pages = book.pages.slice();
  pages.splice(from, 1);
  const at = interiorSlot(pages, to);
  if (at === from) return book;
  pages.splice(at, 0, ref);
  return { ...book, pages: renumber(pages) };
}

/** A blank page drawn on becomes a page like the others. */
export const promoteFiller = (book: Book, id: string): Book =>
  book.pages.some(p => p.id === id && p.role === 'filler')
    ? {
        ...book,
        pages: renumber(book.pages.map(p => (p.id === id ? { ...p, role: 'interior', name: 'Page 0' } : p))),
      }
    : book;
