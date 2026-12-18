// The published books' pure parts (add-book-app; T-184, T-187, T-192, T-193): a file judged by its bytes, the upload
// tickets and drafts on a clock, a manifest read for a reader's versions, the books host told by `Host`, the reader
// read from its folder.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { fixtureManifest } from '@slopesque/book/fixtures';
import { MANIFEST_VERSION } from '@slopesque/book';
import { BOOK_ERRORS, parseEnv } from '@slopesque/shared';
import { checkTexture, isMp3, isWebp } from '../../src/books/book-bytes.js';
import { readManifest } from '../../src/books/book-manifest.js';
import { readReader } from '../../src/books/book-reader.js';
import { BookTickets } from '../../src/books/book-tickets.js';
import { BooksConfig } from '../../src/books/books-config.js';
import { UserError } from '../../src/errors.js';

const TEST_READER_DIR = fileURLToPath(new URL('../fixtures/book-reader', import.meta.url));
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const texture = (n: number) => ({ full: sha(`full${n}`), low: sha(`low${n}`), w: 64, h: 64 });
const manifest = () => fixtureManifest({ pages: [0, 1, 2, 3].map(texture), spine: texture(4), endpapers: [] });
const read = (m: unknown, versions = { min: 2, max: 2 }) =>
  readManifest(Buffer.from(typeof m === 'string' ? m : JSON.stringify(m)), versions);

describe('a book file judged by its bytes', () => {
  it('knows a WebP by its signature, then by sharp (4096 px a side at most)', async () => {
    const webp = await sharp({ create: { width: 10, height: 20, channels: 3, background: '#abc' } })
      .webp()
      .toBuffer();
    expect(isWebp(webp)).toBe(true);
    expect(await checkTexture(webp)).toEqual({ w: 10, h: 20 });
    const png = await sharp(webp).png().toBuffer();
    expect(isWebp(png)).toBe(false);
    await expect(checkTexture(png)).rejects.toThrow(UserError);
    const big = await sharp({ create: { width: 4097, height: 8, channels: 3, background: '#abc' } })
      .webp()
      .toBuffer();
    await expect(checkTexture(big)).rejects.toThrow('plus de 4096 px');
    const html = Buffer.from('RIFF\0\0\0\0WEBP<html><script>alert(1)</script>');
    await expect(checkTexture(html)).rejects.toThrow("ce n'est pas une image WebP");
  });

  it('knows an MP3 by its ID3 tag or a frame header', () => {
    expect(isMp3(Buffer.from([0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 0]))).toBe(true);
    expect(isMp3(Buffer.from([0xff, 0xfb, 0x90, 0x64]))).toBe(true); // MPEG-1 layer III, 128 kb/s, 44.1 kHz
    expect(isMp3(Buffer.from([0xff, 0xfb, 0xf0, 0x64]))).toBe(false); // a bad bit rate
    expect(isMp3(Buffer.from([0x49, 0x44, 0x33, 9]))).toBe(false);
    expect(isMp3(Buffer.from('<!doctype html>'))).toBe(false);
  });
});

describe('the upload tickets', () => {
  it('lasts 15 minutes; the draft stays its account’s as long as its files wait', () => {
    let now = 0;
    const tickets = new BookTickets(60 * 60_000, () => now);
    const t = tickets.give('lea', 'book-1', 'pipo');
    expect(tickets.get(t)).toMatchObject({ accountId: 'lea', bookId: 'book-1', name: 'pipo', manifest: null });
    expect(tickets.draftOwner('book-1')).toBe('lea');
    now = 15 * 60_000;
    expect(tickets.get(t)).toBeNull();
    expect(tickets.draftOwner('book-1')).toBe('lea');
    now = 60 * 60_000;
    expect(tickets.draftOwner('book-1')).toBeNull();
    const again = tickets.give('lea', 'book-1', 'pipo');
    tickets.done(again);
    expect([tickets.get(again), tickets.draftOwner('book-1')]).toEqual([null, null]);
  });
});

describe('a manifest sent for publication', () => {
  it('reads its files by fingerprint', () => {
    const r = read(manifest());
    expect(r.ok && r.files.size).toBe(10);
    expect(r.ok && r.files.get(sha('full0'))).toBe('texture');
  });

  it('reads a soft bound book’s, without board nor spine', () => {
    const textures = { pages: [0, 1, 2, 3].map(texture), spine: null, endpapers: [] };
    const soft = read(fixtureManifest(textures, null, 'softcover'));
    expect(soft.ok && soft.manifest.binding).toEqual({ kind: 'softcover', finish: 'print' });
    expect(soft.ok && soft.files.size).toBe(8);
  });

  it('refuses a version 1 as too old, and a version 2 of a development form, never upgraded', () => {
    const { binding: _, ...v1 } = { ...manifest(), manifestVersion: 1 };
    expect(read(v1)).toEqual({ ok: false, error: BOOK_ERRORS.tooOld });
    expect(read({ ...v1, manifestVersion: 2 })).toMatchObject({ ok: false, error: /^Manifeste invalide \(binding/ });
    const { staples: _s, ...preset } = manifest().preset;
    expect(read({ ...manifest(), preset })).toMatchObject({
      ok: false,
      error: /^Manifeste invalide \(preset\.staples/,
    });
    const sound = { sounds: [], cues: [], crossfadeMs: 0, duckRatio: 1, effectQueueMax: 1, pageTurnSound: true };
    expect(read({ ...manifest(), sound: { ...sound, defaultVolume: 1, pageTurnSoundId: null } }).ok).toBe(true);
    expect(read({ ...manifest(), sound: { ...sound, defaultVolume: 1 } })).toMatchObject({ ok: false });
  });

  it('refuses a soft bound book with a spine, a hard bound one without', () => {
    const soft = { ...manifest(), binding: { kind: 'softcover', finish: 'paper' }, cover: null };
    expect(read(soft)).toEqual({
      ok: false,
      error: 'Manifeste invalide (textures.spine : un livre agrafé n’a pas de dos).',
    });
    const bare = { ...manifest(), textures: { ...manifest().textures, spine: null } };
    expect(read(bare)).toEqual({
      ok: false,
      error: 'Manifeste invalide (textures.spine : manquant pour un livre avec un dos).',
    });
  });

  it('reads a perfect bound book’s, with its spine and no board; refuses it with a board or without its spine', () => {
    const textures = { pages: [0, 1, 2, 3].map(texture), spine: texture(4), endpapers: [] };
    const perfect = fixtureManifest(textures, null, 'perfectbound');
    const r = read(perfect);
    expect(r.ok && r.manifest.binding).toEqual({ kind: 'perfectbound', finish: 'paper' });
    expect(r.ok && r.manifest.cover).toBeNull();
    expect(r.ok && r.files.size).toBe(10);
    expect(read({ ...perfect, cover: manifest().cover })).toEqual({
      ok: false,
      error: 'Manifeste invalide (cover : une couverture souple n’a pas de carton).',
    });
    expect(read({ ...perfect, textures: { ...textures, spine: null } })).toEqual({
      ok: false,
      error: 'Manifeste invalide (textures.spine : manquant pour un livre avec un dos).',
    });
    expect(read({ ...perfect, binding: { kind: 'perfectbound', finish: 'gloss' } }).ok).toBe(false);
  });

  it('refuses a version the reader does not read, an address instead of a fingerprint, one file of two kinds', () => {
    expect(read({ ...manifest(), manifestVersion: 3 })).toEqual({ ok: false, error: BOOK_ERRORS.tooNew });
    expect(read(manifest(), { min: 1, max: 1 })).toEqual({ ok: false, error: BOOK_ERRORS.tooNew });
    expect(read(manifest(), { min: 3, max: 4 })).toEqual({ ok: false, error: BOOK_ERRORS.tooOld });
    expect(read('null')).toEqual({ ok: false, error: 'Manifeste invalide (manifestVersion manquant).' });
    const m = manifest();
    m.textures.spine = { ...m.textures.spine!, low: 'javascript:alert(1)' };
    expect(read(m)).toEqual({
      ok: false,
      error: 'Manifeste invalide (textures.spine.low : une empreinte SHA-256 attendue).',
    });
    const both = fixtureManifest(manifest().textures, {
      sounds: [{ id: 's', src: sha('full0'), kind: 'effect', volume: 1 }],
      cues: [],
      crossfadeMs: 0,
      duckRatio: 0.5,
      effectQueueMax: 1,
      pageTurnSound: false,
      pageTurnSoundId: null,
      defaultVolume: 1,
    });
    expect(read(both)).toEqual({
      ok: false,
      error: 'Manifeste invalide (sound.sounds.0.src : une texture et un son à la fois).',
    });
  });

  it('reads a page turn naming a sound of the book; refuses one naming none', () => {
    const sound = (pageTurnSoundId: string | null) =>
      fixtureManifest(manifest().textures, {
        sounds: [{ id: 'porte', src: sha('porte'), kind: 'effect', volume: 1 }],
        cues: [],
        crossfadeMs: 0,
        duckRatio: 0.5,
        effectQueueMax: 1,
        pageTurnSound: true,
        pageTurnSoundId,
        defaultVolume: 1,
      });
    expect(read(sound('porte')).ok).toBe(true);
    expect(read(sound(null)).ok).toBe(true);
    expect(read(sound('vent'))).toEqual({
      ok: false,
      error: 'Manifeste invalide (sound.pageTurnSoundId : aucun son de sound.sounds).',
    });
  });
});

describe('the books host', () => {
  const config = (BOOKS_PUBLIC_URL: string) => {
    const { env, problems } = parseEnv({
      NODE_ENV: 'development',
      PUBLIC_URL: 'http://localhost:23100',
      DATABASE_URL: 'postgres://x@localhost/x',
      CODE_HMAC_SECRET: 'dev-only-test-secret-books',
      BOOKS_PUBLIC_URL,
    });
    if (!env) throw new Error(problems.join('; '));
    return new BooksConfig(env);
  };

  it('is told by Host, its default port and case aside', () => {
    const https = config('https://livres.example.test');
    expect(https.isBooksHost('livres.example.test')).toBe(true);
    expect(https.isBooksHost('LIVRES.example.test:443')).toBe(true);
    expect(https.isBooksHost('livres.example.test:8443')).toBe(false);
    expect(https.isBooksHost('slopesque.example.test')).toBe(false);
    expect(https.isBooksHost(undefined)).toBe(false);
    expect(https.url('pipo-nuage')).toBe('https://livres.example.test/pipo-nuage/');
    const dev = config('http://127.0.0.1:23100');
    expect([dev.isBooksHost('127.0.0.1:23100'), dev.isBooksHost('localhost:23100')]).toEqual([true, false]);
    expect(config('').hosting()).toBeNull();
    expect(config('').isBooksHost('127.0.0.1:23100')).toBe(false);
  });
});

describe("the server's reader", () => {
  it('is read from its folder, its files under hashed names', () => {
    const r = readReader(TEST_READER_DIR);
    if (typeof r === 'string') throw new Error(r);
    expect([r.hash, r.script, r.style, r.versions]).toEqual([
      'test0001',
      'reader-test0001.js',
      'reader-test0001.css',
      { min: 2, max: 2 },
    ]);
    expect([...r.files.keys()].sort()).toEqual(['reader-test0001.css', 'reader-test0001.js', 'ui-test.woff2']);
  });

  it('publishes only the versions its schema reads, whatever range the reader says', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reader-'));
    for (const f of ['reader.iife.js', 'reader.css']) writeFileSync(join(dir, f), '');
    writeFileSync(join(dir, 'reader.json'), '{ "hash": "wide", "manifestVersions": [1, 3] }');
    const r = readReader(dir);
    expect(typeof r !== 'string' && r.versions).toEqual({ min: MANIFEST_VERSION, max: MANIFEST_VERSION });
    rmSync(dir, { recursive: true });
  });

  it('is missing, or unreadable: why', () => {
    const dir = mkdtempSync(join(tmpdir(), 'reader-'));
    expect(readReader(dir)).toMatch(/^lecteur absent/);
    for (const f of ['reader.iife.js', 'reader.css']) writeFileSync(join(dir, f), '');
    writeFileSync(join(dir, 'reader.json'), '{ "hash": "../x" }');
    expect(readReader(dir)).toMatch(/^reader.json illisible/);
    rmSync(dir, { recursive: true });
  });
});
