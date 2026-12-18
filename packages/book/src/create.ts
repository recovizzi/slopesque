// A new book: its skeleton and its blank pages (« Nouveau livre »). The ids and the date come from the caller when it
// must be deterministic (tests, fixtures).
import { blankDrawing } from './draw-seam.js';
import { COVER_GEOMETRY, makeFormat, pageSurfacePx, type Casing } from './geometry.js';
import { newUlid, type Ulid } from './ids.js';
import { slugFromTitle } from './slug.js';
import { BOOK_VERSION, type Book } from './schema/book.js';
import type { Language } from './schema/common.js';
import { HARDCOVER, type Binding, type BookFormat, type BookShape, type MarginProfile } from './schema/format.js';
import { PAGE_VERSION, type Page, type PageRef, type PageRole } from './schema/page.js';
import { DEFAULT_PRESENTATION } from './schema/presentation.js';
import { EMPTY_SOUND_PLAN } from './schema/sound.js';

/** The hash of a page nothing was drawn on: the host computes the real one at the first save. */
export const EMPTY_HASH = '0'.repeat(64);

export const DEFAULT_INTERIOR_PAGES = 12;
export const MIN_INTERIOR_PAGES = 4;

export interface NewBook {
  title: string;
  author: string;
  shape: BookShape;
  /** Écran by default. */
  marginProfile?: MarginProfile;
  /** Hard bound by default. */
  binding?: Binding;
  language?: Language;
  /** Even, at least 4. */
  interiorPages?: number;
  now?: Date;
  newId?: () => Ulid;
}

export interface BookWithPages {
  book: Book;
  pages: Page[];
}

const pageName = (role: PageRole, n: number): string =>
  role === 'cover-front' ? 'Couverture' : role === 'cover-back' ? 'Quatrième de couverture' : `Page ${n}`;

/** A blank page of this format and casing (white), for this place of the book; `now`: ISO 8601. */
export function blankPage(
  format: BookFormat,
  casing: Casing,
  ref: Pick<PageRef, 'id' | 'name' | 'role'>,
  now: string,
): Page {
  return {
    schemaVersion: PAGE_VERSION,
    id: ref.id,
    name: ref.name,
    role: ref.role,
    draw: blankDrawing(pageSurfacePx(format, casing, ref.role), '#ffffffff'),
    mainText: null,
    important: [],
    checked: [],
    history: null,
    updatedAt: now,
    contentHash: EMPTY_HASH,
  };
}

/** A blank book: the front cover, `interiorPages` blank pages, the back cover. */
export function createBook(o: NewBook): BookWithPages {
  const now = (o.now ?? new Date()).toISOString();
  const newId = o.newId ?? (() => newUlid());
  const interior = o.interiorPages ?? DEFAULT_INTERIOR_PAGES;
  const format = makeFormat(o.shape, o.marginProfile ?? 'screen');
  const casing: Casing = { binding: o.binding ?? HARDCOVER, cover: { ...COVER_GEOMETRY } };
  const roles: PageRole[] = [
    'cover-front',
    ...Array.from<PageRole>({ length: interior }).fill('interior'),
    'cover-back',
  ];
  const pages: Page[] = roles.map((role, i) =>
    blankPage(format, casing, { id: newId(), name: pageName(role, i), role }, now),
  );
  const refs: PageRef[] = pages.map(p => ({
    id: p.id,
    name: p.name,
    role: p.role,
    thumbHash: EMPTY_HASH,
    updatedAt: now,
    printAlerts: { warn: 0, danger: 0 },
    review: false,
  }));
  const book: Book = {
    schemaVersion: BOOK_VERSION,
    id: newId(),
    title: o.title,
    author: o.author,
    slug: slugFromTitle(o.title),
    language: o.language ?? 'fr',
    format,
    ...casing,
    defaults: {
      fontFamily: { kind: 'builtin', key: 'patrick' },
      textColor: '#222222',
      fontSizePt: 18,
      minFontSizePt: 10,
    },
    pages: refs,
    endpapers: { mode: 'auto' },
    spine: { mode: 'auto' },
    sound: { ...EMPTY_SOUND_PLAN, sounds: [], cues: [] },
    customFonts: [],
    presentation: DEFAULT_PRESENTATION,
    publish: null,
    backup: { lastAt: null },
    renderOverrides: null,
    checked: [],
    createdAt: now,
    updatedAt: now,
    lastEditedPageId: refs[1]?.id ?? refs[0].id,
  };
  return { book, pages };
}
