import { describe, expect, it } from 'vitest';
import {
  assetName,
  assetPath,
  bookAssets,
  extensionOf,
  MPH_VERSION,
  pageAssets,
  pageName,
  pagePath,
  readMph,
  referencedAssets,
  thumbName,
  thumbPath,
  typeOf,
  type MphFiles,
} from './mph.js';
import { perfectBook, stapledBook, squareBook } from './fixtures.js';
import type { Page } from './schema/page.js';
import { EMPTY_SOUND_PLAN, type SoundPlan } from './schema/sound.js';
import { choosePageTurn } from './sound/edit.js';
import { json, sound, ulid, withPicture } from './test-support.js';

const A = 'a'.repeat(64),
  B = 'b'.repeat(64),
  C = 'c'.repeat(64);
const NOW = new Date('2026-12-20T08:00:00.000Z');

describe('the paths', () => {
  it('name the files of a project', () => {
    expect(pagePath(ulid(1))).toBe(`pages/${ulid(1)}.json`);
    expect(assetPath(A, 'image/webp')).toBe(`assets/${A}.webp`);
    expect(assetPath(A, 'audio/mpeg')).toBe(`assets/${A}.mp3`);
    expect(assetPath(A, 'application/x-what')).toBe(`assets/${A}.bin`);
    expect(thumbPath(ulid(1), 'f00')).toBe(`thumbs/${ulid(1)}-f00.webp`);
  });
  it('are read back, and nothing else is', () => {
    expect(assetName(`${A}.webp`)).toEqual({ id: A, extension: 'webp' });
    expect(assetName('picture.webp')).toBeNull();
    expect(pageName(`${ulid(2)}.json`)).toBe(ulid(2));
    expect(pageName('book.json')).toBeNull();
    expect(thumbName(`${ulid(2)}-abc.webp`)).toEqual({ pageId: ulid(2), hash: 'abc' });
    expect(thumbName(`${ulid(2)}.webp`)).toBeNull();
  });
  it('give a type its extension and back', () => {
    expect(extensionOf('image/JPEG')).toBe('jpg');
    expect(typeOf('jpg')).toBe('image/jpeg');
    expect(typeOf('bin')).toBe('application/octet-stream');
    expect(typeOf(extensionOf('font/woff2'))).toBe('font/woff2');
  });
});

/** A square book whose page 1 and page 2 show the same picture (A) and whose skeleton has a sound (B). */
function illustrated() {
  const { book, pages } = squareBook();
  const s = sound('ambiance', ulid(3));
  const withSound = { ...book, sound: { ...book.sound, sounds: [{ ...s, assetId: B }] } };
  const shown: Page[] = pages.map((p, i) => (i === 1 || i === 2 ? withPicture(p, A) : p));
  return { book: withSound, pages: shown };
}

describe('the assets a book uses', () => {
  it('are its sounds, fonts and endpapers, and its pages’ pictures, each once', () => {
    const { book, pages } = illustrated();
    expect([...bookAssets(book)]).toEqual([B]);
    expect([...bookAssets({ ...book, endpapers: { mode: 'image', assetId: C } })].sort()).toEqual([B, C]);
    expect([...pageAssets(pages[1])]).toEqual([A]);
    expect([...referencedAssets(book, pages)].sort()).toEqual([A, B]);
  });
});

const ILLUSTRATED = illustrated();

/** The files of a project as stored: JSON as text read back. */
function filesOf(book = ILLUSTRATED.book, pages = ILLUSTRATED.pages, assets = [A, B]): MphFiles {
  const byId = new Map(pages.map(p => [p.id, json(p)]));
  return {
    info: { mphVersion: MPH_VERSION, extensionVersion: '0.3.0' },
    book: json(book),
    page: id => byId.get(id),
    assets: new Set(assets),
  };
}

describe('readMph', () => {
  it('reads a project into a new book, never published', () => {
    const { book, pages } = ILLUSTRATED;
    const r = readMph(filesOf(), { id: ulid(9), now: NOW });
    if (!r.ok) throw new Error(r.issues.join());
    expect(r.book.id).toBe(ulid(9));
    expect(r.book.publish).toBeNull();
    expect(r.book.createdAt).toBe(NOW.toISOString());
    const { id: _id, createdAt: _c, updatedAt: _u, publish: _p, ...rest } = r.book;
    const { id: _i2, createdAt: _c2, updatedAt: _u2, publish: _p2, ...was } = book;
    expect(rest).toEqual(was);
    expect(r.pages).toEqual(pages);
    expect([...r.assets].sort()).toEqual([A, B]);
  });
  it('refuses a newer format, telling it', () => {
    const r = readMph(
      { ...filesOf(), info: { mphVersion: MPH_VERSION + 1, extensionVersion: '9.0.0' } },
      { id: ulid(9), now: NOW },
    );
    expect(r).toMatchObject({ ok: false, reason: 'newer' });
  });
  it('refuses a project of the first version as invalid: no upgrade', () => {
    const { book } = ILLUSTRATED;
    const { binding: _, ...v1 } = { ...json(book), schemaVersion: 1 };
    const r = readMph(
      { ...filesOf(), info: { mphVersion: 1, extensionVersion: '0.2.0' }, book: v1 },
      { id: ulid(9), now: NOW },
    );
    expect(r).toMatchObject({ ok: false, reason: 'invalid' });
    expect(
      readMph({ ...filesOf(), info: { mphVersion: 1, extensionVersion: '0.2.0' } }, { id: ulid(9), now: NOW }),
    ).toMatchObject({ ok: false, reason: 'invalid' });
    expect(MPH_VERSION).toBe(2);
  });
  it('reads a soft bound project, its covers pages', () => {
    const soft = stapledBook();
    const r = readMph(filesOf(soft.book, soft.pages, []), { id: ulid(9), now: NOW });
    if (!r.ok) throw new Error(r.issues.join());
    expect(r.book.binding).toEqual({ kind: 'stapled', finish: 'print' });
    expect(r.pages[0].draw.canvas.width).toBe(r.pages[1].draw.canvas.width);
  });
  it('reads a perfect bound project, in the same version 2', () => {
    const perfect = perfectBook(4);
    const r = readMph(filesOf(perfect.book, perfect.pages, []), { id: ulid(9), now: NOW });
    if (!r.ok) throw new Error(r.issues.join());
    expect(r.book.binding).toEqual({ kind: 'perfectBound', finish: 'paper' });
    expect(r.book.schemaVersion).toBe(2);
  });
  it('refuses a project without its mph.json, or with a broken skeleton', () => {
    expect(readMph({ ...filesOf(), info: undefined }, { id: ulid(9), now: NOW })).toMatchObject({ reason: 'invalid' });
    expect(readMph({ ...filesOf(), book: { title: 'x' } }, { id: ulid(9), now: NOW })).toMatchObject({
      reason: 'invalid',
    });
  });
  it('refuses a project a page of which is missing, or another page’s', () => {
    const { book, pages } = ILLUSTRATED;
    const short = filesOf(book, pages.slice(0, -1));
    const r = readMph(short, { id: ulid(9), now: NOW });
    expect(r).toMatchObject({ ok: false, reason: 'missing-page' });
    if (!r.ok) expect(r.issues[0]).toContain('Quatrième de couverture');
    const swapped = { ...filesOf(), page: (id: string) => (id === pages[1].id ? json(pages[2]) : filesOf().page(id)) };
    expect(readMph(swapped, { id: ulid(9), now: NOW })).toMatchObject({ reason: 'invalid' });
  });
  it('refuses a project an asset of which is missing', () => {
    expect(readMph(filesOf(undefined, undefined, [B]), { id: ulid(9), now: NOW })).toMatchObject({
      ok: false,
      reason: 'missing-asset',
    });
  });
});

describe('the page turn’s sound in a project', () => {
  it('goes through a .mph; one naming no sound of the book refused', () => {
    const door = { ...sound('effect', ulid(1)), name: 'Porte', durationS: 1.2 };
    const plan: SoundPlan = { ...EMPTY_SOUND_PLAN, sounds: [door, sound('ambiance', ulid(3))] };
    const { book: b, pages } = squareBook();
    const files = (p: SoundPlan): MphFiles => ({
      info: { mphVersion: MPH_VERSION, extensionVersion: '0.3.0' },
      book: json({ ...b, sound: p }),
      page: id => json(pages.find(x => x.id === id)),
      assets: new Set([door.assetId]),
    });
    const read = readMph(files(choosePageTurn(plan, door.id)), { id: ulid(9), now: new Date(0) });
    expect(read.ok && read.book.sound.pageTurnSoundId).toBe(door.id);
    const wrong = readMph(files({ ...plan, pageTurnSoundId: ulid(8) }), { id: ulid(9), now: new Date(0) });
    expect(wrong).toMatchObject({ ok: false, reason: 'invalid' });
  });
});
