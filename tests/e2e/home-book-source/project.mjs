// The home book as a project (`.mph`), made from its words (story.mjs) and drawings (pages-a.mjs, pages-b.mjs) with
// the book's own model: square, hard bound, ten interior pages, its endpapers' picture, a starry background behind
// it, closed at first, the page turn heard. The `.mph` is read back by the model (`readMph`) before the app gets it.
import { strToU8, zipSync } from 'fflate';
import {
  assetPath,
  BOOK_FILE,
  createBook,
  endpaperSizeMm,
  MPH_INFO,
  MPH_VERSION,
  pagePath,
  readMph,
} from '@slopesque/book';
import { endpaperPng } from './endpaper.mjs';
import { C } from './geo.mjs';
import { backCover, frontCover, page1, page2, page3, page4 } from './pages-a.mjs';
import { page5, page6, page7, page8, page9, page10 } from './pages-b.mjs';
import { DESCRIPTION, TITLE } from './story.mjs';

const INTERIOR = [page1, page2, page3, page4, page5, page6, page7, page8, page9, page10];
/** The pages' text size (points): an album's, read on a screen. */
const TEXT_PT = 24;
/** The endpapers' picture: pixels per millimetre. */
const ENDPAPER_PX_PER_MM = 4;

/** The book and its pages, and the endpapers' picture. */
export function homeBook() {
  const made = createBook({ title: TITLE, author: TITLE, shape: 'square', interiorPages: INTERIOR.length });
  const size = endpaperSizeMm(made.book);
  const endpaper = endpaperPng(Math.round(size.w * ENDPAPER_PX_PER_MM), Math.round(size.h * ENDPAPER_PX_PER_MM));
  const book = {
    ...made.book,
    slug: 'ma-petite-histoire',
    defaults: { ...made.book.defaults, textColor: C.ink, fontSizePt: TEXT_PT },
    spine: { mode: 'custom', text: TITLE, color: null },
    endpapers: { mode: 'image', assetId: endpaper.sha },
    sound: { ...made.book.sound, pageTurnSound: true },
    presentation: {
      ...made.book.presentation,
      background: { kind: 'starry', density: 0.5, intensity: 'subtle' },
      startClosed: true,
      showNavButtons: true,
      showPageIndicator: true,
      textureQuality: 'standard',
      description: DESCRIPTION,
    },
  };
  const pages = made.pages.map((p, i) => {
    if (p.role === 'cover-front') return frontCover(book, p);
    if (p.role === 'cover-back') return backCover(book, p);
    return INTERIOR[i - 1](book, p);
  });
  return { book, pages, endpaper };
}

/** The `.mph` of the home book (a ZIP), checked by the model first. */
export function homeMph({ extensionVersion }) {
  const { book, pages, endpaper } = homeBook();
  const files = {
    [MPH_INFO]: strToU8(JSON.stringify({ mphVersion: MPH_VERSION, extensionVersion })),
    [BOOK_FILE]: strToU8(JSON.stringify(book)),
    [assetPath(endpaper.sha, 'image/png')]: new Uint8Array(endpaper.bytes),
  };
  for (const p of pages) files[pagePath(p.id)] = strToU8(JSON.stringify(p));
  const read = readMph(
    {
      info: { mphVersion: MPH_VERSION, extensionVersion },
      book,
      page: id => pages.find(p => p.id === id),
      assets: new Set([endpaper.sha]),
    },
    { id: book.id, now: new Date() },
  );
  if (!read.ok) throw new Error(`the home book is refused: ${read.reason} — ${read.issues.join('; ')}`);
  return { buffer: Buffer.from(zipSync(files)), book, pages };
}
