// The books host's home book (add-book-app) and its addresses: read from its folder — every file by its
// fingerprint, within its weight, its manifest checked as an upload's and served under `/_/home/` —, refused with why
// otherwise; the book shipped in the repository readable, French, light, and naming no game around it; and every
// public book address on BOOKS_PUBLIC_URL's origin, never PUBLIC_URL's (the upload's API aside).
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { afterEach, describe, expect, it } from 'vitest';
import { HOME_BOOK_MAX_BYTES } from '@slopesque/book';
import { fixtureManifest } from '@slopesque/book/fixtures';
import { parseEnv } from '@slopesque/shared';
import type { BookRow } from '../../src/books/book-store.js';
import { bookCard, bookOnline } from '../../src/books/book-view.js';
import { BooksConfig } from '../../src/books/books-config.js';
import { HOME_BOOK_DIR, readHomeBook } from '../../src/books/home-book.js';

const VERSIONS = { min: 2, max: 2 };
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach(d => rmSync(d, { recursive: true })));

/** A folder holding a small book: its manifest naming its textures by fingerprint, and those textures. */
async function folder(change: (files: Map<string, Buffer>) => void = () => {}) {
  const dir = mkdtempSync(join(tmpdir(), 'home-book-'));
  dirs.push(dir);
  const files = new Map<string, Buffer>();
  const texture = async (n: number) => {
    const body = await sharp({ create: { width: 8 + n, height: 8, channels: 3, background: '#abc' } })
      .webp()
      .toBuffer();
    files.set(`${sha(body)}.webp`, body);
    return { full: sha(body), low: sha(body), w: 8 + n, h: 8 };
  };
  const pages = await Promise.all([0, 1, 2, 3].map(texture));
  const manifest = fixtureManifest({ pages, spine: await texture(4), endpapers: [] });
  change(files);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(manifest));
  for (const [name, body] of files) writeFileSync(join(dir, name), body);
  return { dir, manifest, files };
}

describe('the home book', () => {
  it('is read from its folder: its files by fingerprint, served under /_/home/, its build hash for the reader', async () => {
    const { dir, manifest, files } = await folder();
    const r = await readHomeBook(dir, VERSIONS, 'reader1');
    if (typeof r === 'string') throw new Error(r);
    const cover = manifest.textures.pages[0]!.full;
    expect(r.manifest.textures.pages[0]!.full).toBe(`_/home/${cover}.webp`);
    expect(r.manifest.build.hash).toMatch(/^[0-9a-f]{64}$/);
    const other = await readHomeBook(dir, VERSIONS, 'reader2');
    expect(typeof other !== 'string' && other.manifest.build.hash).not.toBe(r.manifest.build.hash);
    expect([...r.files.keys()].sort()).toEqual([...files.keys()].sort());
    expect(r.files.get(`${cover}.webp`)?.type).toBe('image/webp');
    expect(r.cover.equals(files.get(`${cover}.webp`)!)).toBe(true);
    expect(JSON.parse(r.json.toString())).toEqual(r.manifest);
  });

  it('is refused, with why: absent, a file missing or not its fingerprint, too heavy, a manifest refused', async () => {
    expect(await readHomeBook(join(tmpdir(), 'nowhere-home'), VERSIONS, 'r')).toMatch(/^livre d'accueil absent/);
    const missing = await folder(f => f.delete([...f.keys()][1]!));
    expect(await readHomeBook(missing.dir, VERSIONS, 'r')).toMatch(/absent$/);
    const swapped = await folder(f => {
      const [name] = [...f.keys()];
      f.set(name!, Buffer.from('autre chose'));
    });
    expect(await readHomeBook(swapped.dir, VERSIONS, 'r')).toMatch(/ne correspond pas à son empreinte$/);
    const heavy = await folder();
    const big = Buffer.alloc(HOME_BOOK_MAX_BYTES, 1);
    const m = {
      ...heavy.manifest,
      textures: { ...heavy.manifest.textures, endpapers: [{ full: sha(big), low: sha(big), w: 8, h: 8 }] },
    };
    writeFileSync(join(heavy.dir, 'manifest.json'), JSON.stringify(m));
    writeFileSync(join(heavy.dir, `${sha(big)}.webp`), big);
    expect(await readHomeBook(heavy.dir, VERSIONS, 'r')).toMatch(/plus que 2097152$/);
    expect(await readHomeBook(heavy.dir, { min: 3, max: 3 }, 'r')).toMatch(/^livre d'accueil : /);
  });

  it('is shipped with the server: readable, French, within its weight, and naming no game around it', async () => {
    const r = await readHomeBook(HOME_BOOK_DIR, VERSIONS, 'reader');
    if (typeof r === 'string') throw new Error(r);
    expect([r.manifest.title, r.manifest.lang, r.manifest.binding.kind]).toEqual([
      'Ma Petite Histoire',
      'fr',
      'hardcover',
    ]);
    expect(r.manifest.textures.pages).toHaveLength(12);
    expect(r.manifest.presentation.background.kind).toBe('starry');
    expect(r.bytes).toBeLessThanOrEqual(HOME_BOOK_MAX_BYTES);
    expect(JSON.stringify(r.manifest)).not.toMatch(/slopesque/i);
    const m = r.manifest;
    const words = [m.title, m.author, m.presentation.description, ...m.text.map(t => t.plain)].join('\n');
    expect(words).not.toMatch(/salon|chat du|extension|https?:|www\./i);
    expect(r.manifest.text.map(t => t.plain).join(' ')).toContain('Il était une fois une page toute blanche.');
    // nothing in the folder but the manifest and the files it names
    expect(readdirSync(HOME_BOOK_DIR).length).toBe(r.files.size + 1);
    expect(readFileSync(join(HOME_BOOK_DIR, 'manifest.json'), 'utf8')).not.toMatch(/_\/home\//);
  });
});

describe('a public book address', () => {
  const config = (PUBLIC_URL: string, BOOKS_PUBLIC_URL: string) => {
    const { env, problems } = parseEnv({
      NODE_ENV: 'development',
      PUBLIC_URL,
      DATABASE_URL: 'postgres://x@localhost/x',
      CODE_HMAC_SECRET: 'dev-only-test-secret-books',
      BOOKS_PUBLIC_URL,
    });
    if (!env) throw new Error(problems.join('; '));
    return new BooksConfig(env);
  };

  it('is always on BOOKS_PUBLIC_URL, never on PUBLIC_URL: the link, hello, the home; the upload stays on the API', () => {
    const c = config('https://jeu.example.test', 'https://livres.example.test');
    expect(c.url('pipo')).toBe('https://livres.example.test/pipo/');
    expect(c.homeUrl).toBe('https://livres.example.test/');
    expect(c.hosting()?.origin).toBe('https://livres.example.test');
    const at = new Date(0);
    const row: BookRow = {
      ...{ id: 'b', name: 'pipo', ownerId: 'a', title: 'Pipo', author: 'Léa', lang: 'fr', buildHash: 'h' },
      ...{ bytes: 1, files: 1, pages: 4, interiorPages: 2, createdAt: at, publishedAt: at, expiresAt: at },
    };
    expect(bookOnline(c, row).url).toBe('https://livres.example.test/pipo/');
    expect(bookCard(c, row)).toMatchObject({
      url: 'https://livres.example.test/pipo/',
      cover: 'https://livres.example.test/pipo/cover.webp?v=h',
    });
    expect(c.uploadUrl).toBe('https://jeu.example.test/api/books/upload');
    for (const v of [c.url('pipo'), c.homeUrl, c.hosting()!.origin]) expect(v).not.toContain('jeu.example.test');
  });
});
