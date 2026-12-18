// The `.mph` file (spec § 5.3): a book's project in a zip — `mph.json` (the versions of the format and of the
// extension), `book.json`, `pages/<id>.json`, `assets/<sha256>.<ext>`, `thumbs/<pageId>-<hash>.webp` — without the
// versions. The same paths name the files of a book on the device (its folder, the extension's storage). Here: the
// paths, the assets a book uses, and the reading of a project's files into a new book (every file checked: schemas,
// invariants, assets present); the zip itself and the assets' fingerprints are the host's.
import { z } from 'zod';
import { drawingBlobs } from './draw-seam.js';
import type { Ulid } from './ids.js';
import { loadBook, loadPage } from './load.js';
import { copyOfBook } from './project.js';
import type { Book } from './schema/book.js';
import { VersionSchema } from './schema/common.js';
import type { Page } from './schema/page.js';

/** 2: the book's binding (a `book.json` of version 2). Only this version is read: an older file is invalid, a newer
 *  one refused saying so. */
export const MPH_VERSION = 2;
export const MphInfoSchema = z.strictObject({
  mphVersion: z.number().int().min(1),
  extensionVersion: VersionSchema,
});
export type MphInfo = z.infer<typeof MphInfoSchema>;

export const MPH_INFO = 'mph.json';
export const BOOK_FILE = 'book.json';
export const PAGES_DIR = 'pages';
export const ASSETS_DIR = 'assets';
export const THUMBS_DIR = 'thumbs';

/** An asset's extension by its type; `bin` for a type not listed. */
const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'audio/mpeg': 'mp3',
  'font/woff2': 'woff2',
  'font/woff': 'woff',
  'font/ttf': 'ttf',
  'font/otf': 'otf',
};
const TYPES: Readonly<Record<string, string>> = Object.fromEntries(Object.entries(EXTENSIONS).map(([t, e]) => [e, t]));

export const extensionOf = (type: string): string => EXTENSIONS[type.split(';')[0].trim().toLowerCase()] ?? 'bin';
/** The type of an extension (`application/octet-stream` for one not listed). */
export const typeOf = (extension: string): string => TYPES[extension.toLowerCase()] ?? 'application/octet-stream';

export const pagePath = (pageId: string): string => `${PAGES_DIR}/${pageId}.json`;
export const assetPath = (assetId: string, type: string): string => `${ASSETS_DIR}/${assetId}.${extensionOf(type)}`;
export const thumbPath = (pageId: string, hash: string): string => `${THUMBS_DIR}/${pageId}-${hash}.webp`;

const ASSET_NAME = /^([0-9a-f]{64})\.([a-z0-9]{1,8})$/;
const PAGE_NAME = /^([0-9A-HJKMNP-TV-Z]{26})\.json$/;
const THUMB_NAME = /^([0-9A-HJKMNP-TV-Z]{26})-([0-9a-zA-Z]{1,128})\.webp$/;

/** An asset's file name read back (`<sha256>.<ext>`), or null. */
export function assetName(name: string): { id: string; extension: string } | null {
  const m = ASSET_NAME.exec(name);
  return m ? { id: m[1], extension: m[2] } : null;
}
/** A page's file name read back (`<id>.json`): its id, or null. */
export const pageName = (name: string): string | null => PAGE_NAME.exec(name)?.[1] ?? null;
/** A thumbnail's file name read back (`<pageId>-<hash>.webp`), or null. */
export function thumbName(name: string): { pageId: string; hash: string } | null {
  const m = THUMB_NAME.exec(name);
  return m ? { pageId: m[1], hash: m[2] } : null;
}

/** The assets the skeleton names: the sounds, the imported fonts, the endpapers' picture. */
export function bookAssets(book: Book): Set<string> {
  const ids = new Set([...book.sound.sounds.map(s => s.assetId), ...book.customFonts.map(f => f.assetId)]);
  if (book.endpapers.mode === 'image') ids.add(book.endpapers.assetId);
  return ids;
}

/** The assets a page needs: its drawing's, and those its kept undo steps bring back. */
export const pageAssets = (page: Page): Set<string> => drawingBlobs(page.draw, page.history?.steps ?? []);

/** Every asset the book and these pages use, once. */
export function referencedAssets(book: Book, pages: Iterable<Page>): Set<string> {
  const ids = bookAssets(book);
  for (const p of pages) for (const id of pageAssets(p)) ids.add(id);
  return ids;
}

/** Why a project's files were refused. */
export type MphRefusal = 'newer' | 'invalid' | 'missing-page' | 'missing-asset';

/** What a project's files hold, as the host read them (the JSON parsed; a file missing: undefined). */
export interface MphFiles {
  info: unknown;
  book: unknown;
  page: (id: string) => unknown;
  /** The assets present, by their fingerprint (each checked against its content by the host). */
  assets: ReadonlySet<string>;
}

export type MphRead =
  { ok: true; book: Book; pages: Page[]; assets: Set<string> } | { ok: false; reason: MphRefusal; issues: string[] };

const refuse = (reason: MphRefusal, issues: string[]): MphRead => ({ ok: false, reason, issues });

/** A project's files read into a new book (`id`, created `now`, never published): every page of the skeleton has
 *  its file, everything is valid, every asset used is present; refused otherwise, with the reason. `assets`: the ones
 *  the book uses (the others in the file are left out). */
export function readMph(files: MphFiles, o: { id: Ulid; now: Date }): MphRead {
  const info = MphInfoSchema.safeParse(files.info);
  if (!info.success) return refuse('invalid', [`${MPH_INFO}: missing or invalid`]);
  if (info.data.mphVersion > MPH_VERSION)
    return refuse('newer', [`${MPH_INFO}: version ${info.data.mphVersion} (this one reads ${MPH_VERSION})`]);
  if (info.data.mphVersion < MPH_VERSION)
    return refuse('invalid', [`${MPH_INFO}: version ${info.data.mphVersion} (this one reads ${MPH_VERSION})`]);
  const book = loadBook(files.book);
  if (!book.ok)
    return refuse(
      'invalid',
      book.issues.map(i => `${BOOK_FILE}: ${i}`),
    );
  const pages: Page[] = [];
  for (const ref of book.value.pages) {
    const raw = files.page(ref.id);
    if (raw === undefined) return refuse('missing-page', [`${pagePath(ref.id)}: missing (${ref.name})`]);
    const page = loadPage(raw, book.value);
    if (!page.ok)
      return refuse(
        'invalid',
        page.issues.map(i => `${pagePath(ref.id)}: ${i}`),
      );
    if (page.value.id !== ref.id) return refuse('invalid', [`${pagePath(ref.id)}: the page of another id`]);
    pages.push(page.value);
  }
  const assets = referencedAssets(book.value, pages);
  const missing = [...assets].filter(id => !files.assets.has(id));
  if (missing.length)
    return refuse(
      'missing-asset',
      missing.map(id => `${ASSETS_DIR}/${id}: missing`),
    );
  return { ok: true, book: copyOfBook(book.value, o), pages, assets };
}
