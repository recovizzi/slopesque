// The EPUB of a book, before its files are written (spec § 9.8, F-180…F-185, T-250…T-255): one EPUB page a page of
// the book, covers included, each on its real side (the front cover and the odd interior pages on the right, the even
// ones and the back cover on the left: where their binding is not); the part of the page each one shows (the finished
// page, a cover's board) and its picture's size; the words of the page; the sounds its cue plays and the corner of its
// sound button, outside the safety zone. Pure: the pictures are rendered by the web, which writes the files (xhtml.ts,
// opf.ts) as they come.
import { coverMarks, pageGeometry, spineSideOf, type Rect, type Size } from '../formats.js';
import type { Book } from '../schema/book.js';
import type { Language } from '../schema/common.js';
import type { PageRole } from '../schema/page.js';
import type { Sound } from '../schema/sound.js';

/** The long side of the pages' pictures: 1600 px by default, 2048 as an option (T-252). */
export const EPUB_SIDES = [1600, 2048] as const;
export type EpubSide = (typeof EPUB_SIDES)[number];

/** A page's picture as rendered: its size and its type (PNG when it has transparency, T-251). */
export interface EpubImage {
  w: number;
  h: number;
  type: 'jpeg' | 'png';
}

export interface EpubSoundUse {
  sound: EpubSound;
  /** An ambience loops; an effect plays once. */
  loop: boolean;
  /** The sound's own volume times the book's (0…1). */
  volume: number;
}

export interface EpubPage {
  /** In the book's order, from 0 (the front cover). */
  index: number;
  /** Its id in the package, and its files' base name. */
  name: string;
  role: PageRole;
  /** « Couverture », « Page 3 »… in the book's language. */
  label: string;
  spread: 'left' | 'right';
  /** The part of the page's drawing the EPUB shows, in millimetres of the page's frame: the finished page, a cover's
   *  board. The render target of the page. */
  box: Rect;
  /** Its picture's size: the box at `side` px on its long side. */
  size: Size;
  /** The safety zone, in millimetres from the box's top left corner. */
  safe: Rect;
  /** The page's words (one text a line; empty: none). */
  text: string;
  sounds: EpubSoundUse[];
  /** The sound button, in millimetres from the box's top left corner (null: the page plays no sound). */
  button: Rect | null;
}

export interface EpubSound {
  /** The sound's id in the book. */
  id: string;
  /** The file to put in the EPUB (the book's asset). */
  assetId: string;
  name: string;
}

export interface EpubModel {
  identifier: string;
  title: string;
  author: string;
  lang: Language;
  /** The day of the build, `YYYY-MM-DD`. */
  date: string;
  /** `dcterms:modified`: `YYYY-MM-DDThh:mm:ssZ`. */
  modified: string;
  pages: EpubPage[];
  /** The sounds the pages play, each once, in the order of their first page. */
  sounds: EpubSound[];
}

export interface EpubInput {
  book: Book;
  /** The words of each page, in the book's order (`drawingText` of its drawing). */
  texts: readonly string[];
  side: EpubSide;
  now: Date;
}

const LABELS: Record<Language, { front: string; back: string; page: (n: number) => string }> = {
  fr: { front: 'Couverture', back: 'Quatrième de couverture', page: n => `Page ${n}` },
  en: { front: 'Cover', back: 'Back cover', page: n => `Page ${n}` },
};

/** The button's side: most of the margin's width, never more than this. */
const BUTTON_MAX_MM = 12;
const BUTTON_SHARE = 0.85;

const relative = (r: Rect, to: Rect): Rect => ({ x: r.x - to.x, y: r.y - to.y, w: r.w, h: r.h });

/** A box at `side` px on its long side. */
export function epubPictureSize(box: Size, side: number): Size {
  const k = side / Math.max(box.w, box.h);
  return { w: Math.max(1, Math.round(box.w * k)), h: Math.max(1, Math.round(box.h * k)) };
}

/** The part of a page the EPUB shows and its safety zone, and the side the page is on (an interior page's number is
 *  its index: the front cover is 0). */
function placeOf(book: Book, role: PageRole, interiorNumber: number) {
  if (role === 'cover-front' || role === 'cover-back') {
    const m = coverMarks(book.format, book.cover, role);
    return {
      box: m.board,
      safe: relative(m.safe, m.board),
      spread: role === 'cover-front' ? 'right' : 'left',
    } as const;
  }
  const spine = spineSideOf(interiorNumber);
  const g = pageGeometry(book.format, spine);
  return { box: g.trim, safe: relative(g.safe, g.trim), spread: spine === 'left' ? 'right' : 'left' } as const;
}

/** The sound button: a square in the bottom corner on the outer side, in the margin left by the safety zone. */
export function soundButton(box: Size, safe: Rect, spread: 'left' | 'right'): Rect {
  const outer = spread === 'right' ? box.w - safe.x - safe.w : safe.x;
  const margin = Math.min(outer, box.h - safe.y - safe.h);
  const side = Math.min(BUTTON_MAX_MM, margin * BUTTON_SHARE);
  const inset = (margin - side) / 2;
  return { x: spread === 'right' ? box.w - inset - side : inset, y: box.h - inset - side, w: side, h: side };
}

const day = (d: Date) => d.toISOString().slice(0, 10);
const second = (d: Date) => `${d.toISOString().slice(0, 19)}Z`;

/** The EPUB of a book: its pages, its sounds, its metadata. */
export function epubModel({ book, texts, side, now }: EpubInput): EpubModel {
  if (texts.length !== book.pages.length) throw new Error('epubModel: one text a page');
  const labels = LABELS[book.language];
  const plan = book.sound;
  const byId = new Map<string, Sound>(plan.sounds.map(s => [s.id, s]));
  const sounds = new Map<string, EpubSound>();
  const use = (id: string | null, loop: boolean): EpubSoundUse[] => {
    const s = id === null ? undefined : byId.get(id);
    if (!s) return [];
    const sound = sounds.get(s.id) ?? { id: s.id, assetId: s.assetId, name: s.name };
    sounds.set(s.id, sound);
    return [{ sound, loop, volume: Math.min(1, Math.max(0, s.volume * plan.defaultVolume)) }];
  };
  const pages = book.pages.map((ref, index): EpubPage => {
    const { box, safe, spread } = placeOf(book, ref.role, index);
    const cue = plan.cues.find(c => c.pageId === ref.id);
    const used = cue ? [...use(cue.silence ? null : cue.ambianceSoundId, true), ...use(cue.effectSoundId, false)] : [];
    const label =
      ref.role === 'cover-front' ? labels.front : ref.role === 'cover-back' ? labels.back : labels.page(index);
    return {
      index,
      name: `page-${String(index).padStart(3, '0')}`,
      role: ref.role,
      label,
      spread,
      box,
      size: epubPictureSize(box, side),
      safe,
      text: texts[index].trim(),
      sounds: used,
      button: used.length ? soundButton(box, safe, spread) : null,
    };
  });
  return {
    identifier: `urn:x-mph:${book.id}`,
    title: book.title,
    author: book.author,
    lang: book.language,
    date: day(now),
    modified: second(now),
    pages,
    sounds: [...sounds.values()],
  };
}
