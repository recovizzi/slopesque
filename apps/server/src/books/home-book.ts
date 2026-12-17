// The books host's home book (add-book-app, R3-12): `/` is a book — « Ma Petite Histoire », what the tool does, told as
// a children's book — read in the server's reader like a published one, but shipped with the server (the folder
// `home-book/` beside `dist/`, made by `tests/e2e/home-book.mjs`): no account, no row, never ending. Its folder holds
// `manifest.json` (every file named by its SHA-256, as an upload's) and the files `<sha256>.webp|mp3`; all of it read
// and checked at start, kept in memory (a weight budget: HOME_BOOK_MAX_BYTES). Served under the server's own `/_/`:
// `/_/home/manifest.json` (no-cache), `/_/home/<sha256>.webp|mp3` (immutable), `/_/home/og.jpg` (its link preview,
// made from the cover once). Without it (missing, invalid), `/` says a few words instead and the start log says why.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Injectable, Logger } from '@nestjs/common';
import { bookBuildHash, mapManifestFiles, type BookManifest } from '@slopesque/book';
import { BOOK_FILE_TYPES } from './book-files.js';
import { readManifest } from './book-manifest.js';
import { BookReader } from './book-reader.js';
import { ogBackground, ogImage } from './og-image.js';

/** The home book's folder in the repository and in the server's image (next to `dist/`). */
export const HOME_BOOK_DIR = fileURLToPath(new URL('../../home-book/', import.meta.url));
/** What the home book weighs at most, its files and manifest together. */
export const HOME_BOOK_MAX_BYTES = 2 * 1024 * 1024;
/** Where the home book's files are served, relative to `/`. */
export const HOME_PATH = '_/home/';

export interface HomeFile {
  body: Buffer;
  type: string;
}
export interface HomeBookBuild {
  /** The manifest as served: its files under HOME_PATH, its build hash for the server's reader. */
  manifest: BookManifest;
  json: Buffer;
  /** Served under HOME_PATH by their name (`<sha256>.webp|mp3`). */
  files: Map<string, HomeFile>;
  /** The cover's texture, for the link preview. */
  cover: Buffer;
  bytes: number;
}

const sha256 = (b: Buffer) => createHash('sha256').update(b).digest('hex');

/** The home book in `dir`, read for a reader of `readerHash` reading the manifest versions `versions`, or why not. */
export async function readHomeBook(
  dir: string,
  versions: { min: number; max: number },
  readerHash: string,
): Promise<HomeBookBuild | string> {
  const at = (name: string) => `${dir.replace(/\/+$/, '')}/${name}`;
  if (!existsSync(at('manifest.json'))) return `livre d'accueil absent (${dir})`;
  const raw = readFileSync(at('manifest.json'));
  const read = readManifest(raw, versions);
  if (!read.ok) return `livre d'accueil : ${read.error}`;
  const files = new Map<string, HomeFile>();
  let bytes = raw.length;
  for (const [sha, kind] of read.files) {
    const { ext, type } = BOOK_FILE_TYPES[kind];
    const name = `${sha}.${ext}`;
    if (!existsSync(at(name))) return `livre d'accueil : ${name} absent`;
    const body = readFileSync(at(name));
    if (sha256(body) !== sha) return `livre d'accueil : ${name} ne correspond pas à son empreinte`;
    files.set(name, { body, type });
    bytes += body.length;
  }
  if (bytes > HOME_BOOK_MAX_BYTES) return `livre d'accueil : ${bytes} octets, plus que ${HOME_BOOK_MAX_BYTES}`;
  const mapped = mapManifestFiles(read.manifest, (sha, kind) => `${HOME_PATH}${sha}.${BOOK_FILE_TYPES[kind].ext}`);
  const hash = await bookBuildHash(mapped, readerHash);
  const manifest = { ...mapped, build: { ...mapped.build, hash } };
  const cover = files.get(`${read.manifest.textures.pages[0]!.full}.webp`)!.body;
  return { manifest, json: Buffer.from(JSON.stringify(manifest)), files, cover, bytes };
}

@Injectable()
export class HomeBook {
  private readonly log = new Logger('Livres');
  private loaded: Promise<HomeBookBuild | null> | null = null;
  private og: Promise<Buffer> | null = null;

  constructor(private readonly reader: BookReader) {}

  /** The home book, read once (null: none, and why was logged). */
  get(): Promise<HomeBookBuild | null> {
    const build = this.reader.build;
    if (!build) return Promise.resolve(null);
    this.loaded ??= readHomeBook(HOME_BOOK_DIR, build.versions, build.hash).then(r => {
      if (typeof r !== 'string') return r;
      this.log.warn(`${r} : l'accueil des livres en quelques mots`);
      return null;
    });
    return this.loaded;
  }

  /** Its link preview picture (1200 × 630 JPEG), made from its cover once. */
  ogImage(home: HomeBookBuild): Promise<Buffer> {
    this.og ??= ogImage(home.cover, ogBackground(home.manifest.presentation)).catch((e: unknown) => {
      this.og = null;
      throw e;
    });
    return this.og;
  }
}
