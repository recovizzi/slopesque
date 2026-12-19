// The EPUB of a book, before its files are written (spec F-180…F-185, T-250…T-255): its spine follows the open book's
// spreads (spreads.ts) — the front cover alone on the right, the front endpaper on the left facing page 1, 2 | 3, …, the
// last page on the left facing the back endpaper, the back cover alone on the left —, each EPUB page on its side; the
// part of the drawing each one shows (the finished page, a cover's board, an endpaper's face at the finished size);
// the words of the page; the sounds its cue plays and the corner of its sound button, outside the safety zone. The two
// endpapers share their picture, as the book's do. Pure: the pictures are rendered by the web, which writes the files
// (xhtml.ts, opf.ts) as they come.
import { endpaperFaceMm } from '../cover/endpapers.js';
import { EPUB_LARGE_SIDE, EPUB_SIDE, type RenderTarget } from '../render/targets.js';
import { placeMarks, placeOf, type PagePlace, type Rect, type Size } from '../geometry.js';
import { spreadFaces, type SpreadFace } from '../spreads.js';
import type { Book } from '../schema/book.js';
import type { Language } from '../schema/common.js';
import type { PageRole } from '../schema/page.js';
import type { Sound } from '../schema/sound.js';

/** The long side of the pages' pictures: 1600 px by default, 2048 as an option (T-252). */
export const EPUB_SIDES = [EPUB_SIDE, EPUB_LARGE_SIDE] as const;
export type EpubSide = (typeof EPUB_SIDES)[number];

/** The render target of the pictures at this side. */
export const epubTarget = (side: EpubSide): RenderTarget => (side === EPUB_SIDE ? 'epub' : 'epub-large');

/** A page's picture as rendered: its size. Always a JPEG: the pages are on paper, never transparent (T-251). */
export interface EpubImage {
  w: number;
  h: number;
}

export interface EpubSoundUse {
  sound: EpubSound;
  /** An ambience loops; an effect plays once. */
  loop: boolean;
  /** The sound's own volume times the book's (0…1). */
  volume: number;
}

/** What an EPUB page shows: a page of the book (its index in `book.pages`, its role) or an endpaper (the front one
 *  facing page 1, the back one facing the last page). */
export type EpubSource = { kind: 'page'; index: number; role: PageRole } | { kind: 'endpaper'; side: 'front' | 'back' };

export interface EpubPage {
  /** In the spine's order, from 0 (the front cover). */
  index: number;
  /** Its id in the package, and its XHTML's base name. */
  name: string;
  /** Its picture's base name: a page's own, the endpapers' one picture. */
  picture: string;
  source: EpubSource;
  /** « Couverture », « Page 3 », « Garde de devant »… in the book's language. */
  label: string;
  spread: 'left' | 'right';
  /** The part of the drawing the EPUB shows, in millimetres of the drawing's frame: the finished page, a cover's
   *  board, an endpaper's face at the finished size. The render target of the page. */
  box: Rect;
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
  now: Date;
}

interface Labels {
  front: string;
  back: string;
  page: (n: number) => string;
  endpaper: Record<'front' | 'back', string>;
}

const LABELS: Record<Language, Labels> = {
  fr: {
    front: 'Couverture',
    back: 'Quatrième de couverture',
    page: n => `Page ${n}`,
    endpaper: { front: 'Garde de devant', back: 'Garde de fin' },
  },
  en: {
    front: 'Cover',
    back: 'Back cover',
    page: n => `Page ${n}`,
    endpaper: { front: 'Front endpaper', back: 'Back endpaper' },
  },
};

/** The endpapers' picture's base name. */
const ENDPAPER_PICTURE = 'endpaper';

/** The button's side: most of the margin's width, never more than this. */
const BUTTON_MAX_MM = 12;
const BUTTON_SHARE = 0.85;

const relative = (r: Rect, to: Rect): Rect => ({ x: r.x - to.x, y: r.y - to.y, w: r.w, h: r.h });

/** The part of a page the EPUB shows and its safety zone. */
function shownPart(book: Book, place: PagePlace) {
  const m = placeMarks(book.format, book, place);
  return { box: m.face, safe: relative(m.safe, m.face) };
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

/** The EPUB pages in the spine's order: the open book's spreads, side by side. */
const spineFaces = (book: Book) =>
  spreadFaces(book.pages).flatMap(s =>
    (['left', 'right'] as const).flatMap(spread => {
      const face: SpreadFace | null = s[spread];
      return face ? [{ face, spread }] : [];
    }),
  );

/** The EPUB of a book: its pages, its sounds, its metadata. */
export function epubModel({ book, texts, now }: EpubInput): EpubModel {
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
  const roles = book.pages.map(p => p.role);
  const endpaperBox = endpaperFaceMm(book);
  const pages = spineFaces(book).map(({ face, spread }, index): EpubPage => {
    if (face.kind === 'endpaper') {
      const side = spread === 'left' ? 'front' : 'back';
      return {
        index,
        name: `endpaper-${side}`,
        picture: ENDPAPER_PICTURE,
        source: { kind: 'endpaper', side },
        label: labels.endpaper[side],
        spread,
        box: endpaperBox,
        safe: { x: 0, y: 0, w: endpaperBox.w, h: endpaperBox.h },
        text: '',
        sounds: [],
        button: null,
      };
    }
    const ref = book.pages[face.index];
    const { box, safe } = shownPart(book, placeOf(roles, face.index));
    const cue = plan.cues.find(c => c.pageId === ref.id);
    const used = cue ? [...use(cue.silence ? null : cue.ambianceSoundId, true), ...use(cue.effectSoundId, false)] : [];
    const label =
      ref.role === 'cover-front' ? labels.front : ref.role === 'cover-back' ? labels.back : labels.page(face.index);
    const name = `page-${String(face.index).padStart(3, '0')}`;
    return {
      index,
      name,
      picture: name,
      source: { kind: 'page', index: face.index, role: ref.role },
      label,
      spread,
      box,
      safe,
      text: texts[face.index].trim(),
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
