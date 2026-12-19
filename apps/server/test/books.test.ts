// Ma Petite Histoire's publication (openspec: add-book-app, book-publish), against the built server (dist/): what
// `hello` says, the name checked while typed, the ticket and its refusals, the upload (manifest, files one per request,
// commit) and what it refuses, a republication that sends only what changed, a name taken meanwhile, « Mes livres en
// ligne », « Prolonger », « Retirer ». The pages served: books-serve.test.ts; the 30 days: books-retention.test.ts.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { BOOK_ERRORS, DAY, type BookNameCheck, type BookOnline } from '@slopesque/shared';
import { bucketKeys, publishing, sha256, smallBook } from './support/books.js';
import { load } from './support/media.js';
import { ask, dbUp, startServer, type Server } from './support/server.js';

let srv: Server;
const { sendManifest, sendFile, commit, publish, author } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const value = async <T>(p: { s: Parameters<typeof ask>[0] }, ev: string, body: unknown) => {
  const r = await ask<T>(p.s, ev, body);
  if (!r.ok) throw new Error(`${ev} refused: ${r.error}`);
  return r.value;
};
const error = async (p: { s: Parameters<typeof ask>[0] }, ev: string, body: unknown) => {
  const r = await ask(p.s, ev, body);
  if (r.ok) throw new Error(`${ev} accepted, a refusal was expected`);
  return r.error;
};

describe.skipIf(!dbUp)('Ma Petite Histoire: publishing a book', () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('says in hello where the books go, for how long, how heavy and how many', async () => {
    const lea = await author();
    expect(lea.hello.books).toEqual({ origin: srv.BOOKS, lifetimeDays: 30, maxBytes: 60 * 1024 * 1024, bookLimit: 5 });
  });

  it('folds a name and says why one cannot be taken', async () => {
    const lea = await author();
    const check = (name: string, bookId: string | null = null) =>
      value<BookNameCheck>(lea, 'book:check-name', { name, bookId });
    expect(await check("  Pipo l'Été du Nuage !  ")).toEqual({ ok: true, name: 'pipo-l-ete-du-nuage' });
    expect(await check('abc')).toEqual({ ok: false, name: 'abc', reason: 'short' });
    expect(await check('x'.repeat(61))).toMatchObject({ ok: false, reason: 'long' });
    expect(await check('!!!')).toEqual({ ok: false, name: '', reason: 'invalid' });
    expect(await check('Admin')).toEqual({ ok: false, name: 'admin', reason: 'reserved' });
    const name = unique('pris');
    const mine = await publish(lea, name, await smallBook());
    const max = await author('Max');
    expect(await value<BookNameCheck>(max, 'book:check-name', { name, bookId: null })).toEqual({
      ok: false,
      name,
      reason: 'taken',
    });
    // its own name is free for the book itself, not for another of mine
    expect(await check(name, mine.bookId)).toEqual({ ok: true, name });
    expect(await check(name)).toMatchObject({ ok: false, reason: 'taken' });
  });

  it('publishes a book: online for 30 days at its name, listed in « Mes livres en ligne »', async () => {
    const lea = await author();
    const name = unique('pipo');
    const book = await smallBook({ sound: true });
    const t = await value<{ ok: true; ticket: string; url: string; bookId: string }>(lea, 'book:get-ticket', {
      bookId: null,
      name,
      bytes: 50_000,
      fileCount: book.files.size,
    });
    expect(t.url).toBe(`${srv.URL}/api/books/upload`);
    const m = await sendManifest(t.url, t.ticket, book.manifest);
    expect(m.answer.ok && [...m.answer.value.missing].sort()).toEqual([...book.files.keys()].sort());
    // the commit before every file: what is still missing
    const first = m.answer.ok ? m.answer.value.missing[0]! : '';
    await sendFile(t.url, t.ticket, first, book.files.get(first)!);
    const early = await commit(t.url, t.ticket);
    expect(early.answer.ok && early.answer.value).toEqual({
      reason: 'missing',
      missing: expect.not.arrayContaining([first]) as unknown,
    });
    for (const [sha, body] of book.files) if (sha !== first) await sendFile(t.url, t.ticket, sha, body);
    const done = await commit(t.url, t.ticket);
    expect(done.answer.ok).toBe(true);
    const online = done.answer.ok ? (done.answer.value as BookOnline) : null;
    expect(online).toMatchObject({ bookId: t.bookId, name, title: book.manifest.title, url: `${srv.BOOKS}/${name}/` });
    expect(online!.buildHash).toMatch(/^[0-9a-f]{64}$/);
    expect(Math.abs(online!.expiresAt - Date.now() - 30 * DAY)).toBeLessThan(60_000);
    expect(await value<BookOnline[]>(lea, 'book:list', {})).toEqual([online]);
    // the ticket is spent
    expect((await commit(t.url, t.ticket)).answer).toEqual({ ok: false, error: BOOK_ERRORS.ticket });
  });

  it('publishes a soft bound book: no spine among its files, its binding in the manifest served', async () => {
    const lea = await author();
    const book = await smallBook({ stapled: true });
    expect(book.manifest.textures.spine).toBeNull();
    const online = await publish(lea, unique('journal'), book);
    const rows = await srv.db`select sha256 from book_files where book_id = ${online.bookId} and kind = 'texture'`;
    expect(rows).toHaveLength(book.manifest.textures.pages.length * 2);
  });

  it('republishes under the same id, sending only the files that changed', async () => {
    const lea = await author();
    const name = unique('republie');
    const book = await smallBook();
    const first = await publish(lea, name, book);
    const oldCover = book.manifest.textures.pages[0]!.full;
    const cover = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#123456' } })
      .webp()
      .toBuffer();
    book.files.set(sha256(cover), cover);
    book.manifest.textures.pages[0] = { ...book.manifest.textures.pages[0]!, full: sha256(cover) };
    const t = await value<{ ok: true; ticket: string; url: string; bookId: string }>(lea, 'book:get-ticket', {
      bookId: first.bookId,
      name,
      bytes: 50_000,
      fileCount: book.files.size,
    });
    expect(t.bookId).toBe(first.bookId);
    const m = await sendManifest(t.url, t.ticket, book.manifest);
    expect(m.answer).toEqual({ ok: true, value: { missing: [sha256(cover)] } });
    await sendFile(t.url, t.ticket, sha256(cover), cover);
    const again = await commit(t.url, t.ticket);
    expect(again.answer.ok && again.answer.value).toMatchObject({ bookId: first.bookId, name });
    const rows = await srv.db`select sha256 from book_files where book_id = ${first.bookId} and kind = 'texture'`;
    expect(rows.map(r => r.sha256 as string)).toContain(sha256(cover));
    // the old cover no longer referenced: as many textures as before
    expect(rows).toHaveLength((book.manifest.textures.pages.length + 1) * 2);
    expect(rows.map(r => r.sha256 as string)).not.toContain(oldCover);
    const keys = await bucketKeys(`${first.bookId}/`);
    expect(keys).not.toContain(`${first.bookId}/f/${oldCover}.webp`);
    // one manifest, one preview and one cover's thumbnail: the new ones
    expect(keys.filter(k => !k.includes('/f/'))).toHaveLength(3);
  });

  it('refuses an upload without a valid ticket, a file not named, damaged or of the wrong kind', async () => {
    const lea = await author();
    const book = await smallBook({ sound: true });
    const t = await value<{ ok: true; ticket: string; url: string }>(lea, 'book:get-ticket', {
      bookId: null,
      name: unique('refus'),
      bytes: 50_000,
      fileCount: book.files.size,
    });
    const none = await load(`${t.url}/manifest`, { method: 'PUT', body: '{}' });
    expect([none.status, await none.json()]).toEqual([403, { ok: false, error: BOOK_ERRORS.ticket }]);
    const [sha, body] = [...book.files][0]!;
    expect((await sendFile(t.url, t.ticket, sha, body)).answer).toEqual({
      ok: false,
      error: "Envoie d'abord le manifeste.",
    });
    await sendManifest(t.url, t.ticket, book.manifest);
    const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#fff' } })
      .png()
      .toBuffer();
    expect((await sendFile(t.url, t.ticket, sha256(png), png)).answer).toEqual({
      ok: false,
      error: 'Fichier refusé : le manifeste ne le nomme pas.',
    });
    expect((await sendFile(t.url, t.ticket, sha, Buffer.concat([body, Buffer.from([0])]))).answer).toMatchObject({
      ok: false,
      error: expect.stringContaining('Fichier abîmé') as unknown,
    });
    // a texture that is a PNG, a sound that is a picture: refused by their bytes, whatever their name says
    const m = book.manifest;
    const spine = { ...m.textures.spine!, full: sha256(png) };
    await sendManifest(t.url, t.ticket, { ...m, textures: { ...m.textures, spine } });
    expect((await sendFile(t.url, t.ticket, sha256(png), png)).answer).toEqual({
      ok: false,
      error: "Texture refusée : ce n'est pas une image WebP.",
    });
    const sounds = [{ ...m.sound!.sounds[0]!, src: sha256(png) }];
    await sendManifest(t.url, t.ticket, { ...m, sound: { ...m.sound!, sounds } });
    expect((await sendFile(t.url, t.ticket, sha256(png), png)).answer).toEqual({
      ok: false,
      error: "Son refusé : ce n'est pas un MP3.",
    });
  });

  it('refuses a manifest unreadable, invalid, too new or too old, whole and before any file', async () => {
    const lea = await author();
    const book = await smallBook();
    const t = await value<{ ok: true; ticket: string; url: string }>(lea, 'book:get-ticket', {
      bookId: null,
      name: unique('manifeste'),
      bytes: 50_000,
      fileCount: book.files.size,
    });
    const refused = async (m: unknown) => {
      const r = await sendManifest(t.url, t.ticket, typeof m === 'string' ? m : JSON.stringify(m));
      return r.answer.ok ? 'accepted' : r.answer.error;
    };
    expect(await refused('{ pas du JSON')).toBe('Manifeste invalide (JSON illisible).');
    expect(await refused({ ...book.manifest, manifestVersion: 3 })).toBe(BOOK_ERRORS.tooNew);
    expect(await refused({ ...book.manifest, manifestVersion: 1 })).toBe(BOOK_ERRORS.tooOld);
    expect(await refused({ ...book.manifest, lang: 'de' })).toMatch(/^Manifeste invalide \(lang/);
    const spine = { ...book.manifest.textures.spine, full: 'https://ailleurs.test/x.webp' };
    expect(await refused({ ...book.manifest, textures: { ...book.manifest.textures, spine } })).toBe(
      'Manifeste invalide (textures.spine.full : une empreinte SHA-256 attendue).',
    );
    const pages = book.manifest.textures.pages.slice(0, 3);
    expect(await refused({ ...book.manifest, textures: { ...book.manifest.textures, pages } })).toBe(
      'Manifeste invalide (textures.pages : un nombre pair de pages intérieures).',
    );
  });

  it('gives the name to the first commit; the other keeps its files for another name', async () => {
    const [lea, max] = [await author('Léa'), await author('Max')];
    const name = unique('course');
    const [a, b] = [await smallBook(), await smallBook()];
    const ta = await value<{ ok: true; ticket: string; url: string }>(lea, 'book:get-ticket', {
      bookId: null,
      name,
      bytes: 50_000,
      fileCount: a.files.size,
    });
    const tb = await value<{ ok: true; ticket: string; url: string; bookId: string }>(max, 'book:get-ticket', {
      bookId: null,
      name,
      bytes: 50_000,
      fileCount: b.files.size,
    });
    for (const [t, book] of [
      [ta, a],
      [tb, b],
    ] as const) {
      await sendManifest(t.url, t.ticket, book.manifest);
      for (const [sha, body] of book.files) await sendFile(t.url, t.ticket, sha, body);
    }
    expect((await commit(ta.url, ta.ticket)).answer.ok).toBe(true);
    expect((await commit(tb.url, tb.ticket)).answer).toEqual({ ok: true, value: { reason: 'taken' } });
    // Max chooses another name: the same book, nothing to send again
    const other = unique('course-bis');
    const t2 = await value<{ ok: true; ticket: string; url: string; bookId: string }>(max, 'book:get-ticket', {
      bookId: tb.bookId,
      name: other,
      bytes: 50_000,
      fileCount: b.files.size,
    });
    expect(t2.bookId).toBe(tb.bookId);
    expect((await sendManifest(t2.url, t2.ticket, b.manifest)).answer).toEqual({ ok: true, value: { missing: [] } });
    expect((await commit(t2.url, t2.ticket)).answer).toMatchObject({ ok: true, value: { name: other } });
  });

  it('publishes a page turn that plays a sound of the book; refuses one naming none of its sounds', async () => {
    const lea = await author();
    const ok = await publish(lea, unique('tourne'), await smallBook({ turn: 2_000 }));
    const served = await load(`${srv.BOOKS}/${ok.name}/manifest.json`);
    const m = (await served.json()) as { sound: { pageTurnSoundId: string | null } };
    expect(m.sound.pageTurnSoundId).toBe('page');
    const wrong = await smallBook({ turn: 2_000 });
    wrong.manifest.sound!.pageTurnSoundId = 'nothing';
    await expect(publish(lea, unique('inconnu'), wrong)).rejects.toThrow(
      'manifest refused: Manifeste invalide (sound.pageTurnSoundId : aucun son de sound.sounds).',
    );
  });

  it("refuses another account's book, a member of no room, a book too heavy", async () => {
    const lea = await author();
    const mine = await publish(lea, unique('a-lea'), await smallBook());
    const max = await author('Max');
    const book = await smallBook();
    const asked = { bookId: mine.bookId, name: unique('vol'), bytes: 50_000, fileCount: book.files.size };
    expect(await error(max, 'book:get-ticket', asked)).toBe(BOOK_ERRORS.owner);
    const alone = await srv.player({ name: 'Seul' });
    expect(await error(alone, 'book:get-ticket', { ...asked, bookId: null })).toBe(BOOK_ERRORS.rights);
    expect(await error(lea, 'book:get-ticket', { ...asked, bookId: null, bytes: 72 * 1024 * 1024 })).toBe(
      '72 Mo, 60 au plus : baisse la définition des textures ou des sons.',
    );
    expect(await error(max, 'book:extend', { bookId: mine.bookId })).toBe(BOOK_ERRORS.offline);
    expect(await error(max, 'book:unpublish', { bookId: mine.bookId })).toBe(BOOK_ERRORS.offline);
  });

  it('« Prolonger » : online again for 30 days from now, same name; « Retirer » : offline at once', async () => {
    const lea = await author();
    const name = unique('prolonge');
    const b = await publish(lea, name, await smallBook());
    await srv.db`update books set expires_at = now() + interval '2 days' where id = ${b.bookId}`;
    const longer = await value<BookOnline>(lea, 'book:extend', { bookId: b.bookId });
    expect(longer.name).toBe(name);
    expect(Math.abs(longer.expiresAt - Date.now() - 30 * DAY)).toBeLessThan(60_000);
    expect(await value(lea, 'book:unpublish', { bookId: b.bookId })).toBeNull();
    expect(await value<BookOnline[]>(lea, 'book:list', {})).toEqual([]);
    expect((await load(`${srv.BOOKS}/${name}/`)).status).toBe(404);
    expect(await srv.db`select 1 from books where id = ${b.bookId}`).toHaveLength(0);
    expect(await value<BookNameCheck>(lea, 'book:check-name', { name, bookId: null })).toEqual({ ok: true, name });
  });
});
