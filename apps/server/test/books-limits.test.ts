// The publication's limits and its absence (openspec: add-book-app, T-188, T-196), against the built server (dist/):
// the books per account (a republication is not one more), the weight from the configuration, the names checked 30 a
// minute; and a server without BOOKS_PUBLIC_URL: `hello.books` null, a ticket refused with why, /api/health and
// `services:check` saying it.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { BOOK_ERRORS, bookQuotaError, type BookTicket } from '@slopesque/shared';
import { bucketKeys, publishing, sha256, smallBook } from './support/books.js';
import { load } from './support/media.js';
import { ask, dbUp, startServer, type Server } from './support/server.js';

let srv: Server;
const { publish, author, sendManifest, sendFile, commit } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const refusedWith = async (s: Parameters<typeof ask>[0], ev: string, body: unknown) => {
  const r = await ask(s, ev, body);
  return r.ok ? 'accepted' : r.error;
};

/** The name of a book this file keeps online, read again by the full server. */
let onlineHere: string | undefined;

describe.skipIf(!dbUp)('Ma Petite Histoire: the limits of the publication', () => {
  beforeAll(async () => {
    srv = await startServer({ env: { BOOKS_PER_ACCOUNT: '1', BOOKS_MAX_MB: '1', BOOKS_TTL_DAYS: '14' } });
  });
  afterAll(() => srv?.stop());

  it('says the configured limits in hello', async () => {
    const lea = await author();
    expect(lea.hello.books).toMatchObject({ lifetimeDays: 14, maxBytes: 1024 * 1024, bookLimit: 1 });
  });

  it('counts the books online per account; a republication is not one more', async () => {
    const lea = await author();
    const book = await smallBook();
    const first = await publish(lea, unique('quota'), book);
    const next = { bookId: null, name: unique('quota-2'), bytes: 50_000, fileCount: book.files.size };
    expect(await refusedWith(lea.s, 'book:get-ticket', next)).toBe(bookQuotaError(1));
    expect((await publish(lea, first.name, book, first.bookId)).bookId).toBe(first.bookId);
    // retired, its place is free again
    await ask(lea.s, 'book:unpublish', { bookId: first.bookId });
    expect((await publish(lea, unique('quota-3'), book)).name).toMatch(/^quota-3-/);
  });

  it('refuses a book heavier than BOOKS_MAX_MB, announced or sent', async () => {
    const lea = await author();
    const book = await smallBook();
    const asked = { bookId: null, name: unique('lourd'), bytes: 3 * 1024 * 1024, fileCount: book.files.size };
    expect(await refusedWith(lea.s, 'book:get-ticket', asked)).toBe(
      '3 Mo, 1 au plus : baisse la définition des textures ou des sons.',
    );
    // announced light, sent heavy: the file that crosses the limit is refused as it arrives
    const noise = await sharp(randomBytes(700 * 700 * 3), { raw: { width: 700, height: 700, channels: 3 } })
      .webp({ lossless: true })
      .toBuffer();
    book.files.set(sha256(noise), noise);
    book.manifest.textures.pages[1] = { full: sha256(noise), low: sha256(noise), w: 700, h: 700 };
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', { ...asked, bytes: 50_000 });
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    const m = await sendManifest(t.value.url, t.value.ticket, book.manifest);
    const refused = [];
    for (const sha of m.answer.ok ? m.answer.value.missing : [])
      refused.push((await sendFile(t.value.url, t.value.ticket, sha, book.files.get(sha)!)).answer);
    expect(refused).toContainEqual({ ok: false, error: expect.stringMatching(/^2 Mo, 1 au plus/) as unknown });
    expect((await commit(t.value.url, t.value.ticket)).answer).toMatchObject({
      ok: true,
      value: { reason: 'missing' },
    });
  });

  it('refuses a file once the weight is passed, before storing it, and keeps the count right', async () => {
    const lea = await author();
    const book = await smallBook();
    const pic = () =>
      sharp(randomBytes(500 * 500 * 3), { raw: { width: 500, height: 500, channels: 3 } })
        .webp({ lossless: true })
        .toBuffer();
    const [a, b] = [await pic(), await pic()];
    expect(a.length).toBeGreaterThan(400_000);
    expect(a.length + b.length).toBeGreaterThan(1024 * 1024);
    book.files.clear();
    for (const f of [a, b]) book.files.set(sha256(f), f);
    book.manifest.textures.pages[0] = { full: sha256(a), low: sha256(a), w: 500, h: 500 };
    book.manifest.textures.pages[1] = { full: sha256(b), low: sha256(b), w: 500, h: 500 };
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', {
      bookId: null,
      name: unique('route'),
      bytes: 50_000,
      fileCount: 2,
    });
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    await sendManifest(t.value.url, t.value.ticket, book.manifest);
    expect((await sendFile(t.value.url, t.value.ticket, sha256(a), a)).answer).toEqual({ ok: true, value: null });
    const second = await sendFile(t.value.url, t.value.ticket, sha256(b), b);
    expect(second.answer).toMatchObject({ ok: false, error: expect.stringMatching(/^2 Mo, 1 au plus/) as unknown });
    expect(await bucketKeys(`${t.value.bookId}/`)).toEqual([`${t.value.bookId}/f/${sha256(a)}.webp`]);
    // the refused file is not counted: the first, sent again, still passes
    expect((await sendFile(t.value.url, t.value.ticket, sha256(a), a)).answer).toEqual({ ok: true, value: null });
  });

  it('refuses a file over 10 MB and a manifest over 2 MB, unread', async () => {
    const lea = await author();
    const book = await smallBook();
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', {
      bookId: null,
      name: unique('gros'),
      bytes: 50_000,
      fileCount: book.files.size,
    });
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    const big = await sendManifest(t.value.url, t.value.ticket, ' '.repeat(2 * 1024 * 1024 + 1));
    expect([big.status, big.answer]).toEqual([413, { ok: false, error: 'Fichier trop gros.' }]);
    await sendManifest(t.value.url, t.value.ticket, book.manifest);
    const huge = await sendFile(t.value.url, t.value.ticket, 'f'.repeat(64), Buffer.alloc(10 * 1024 * 1024 + 1));
    expect([huge.status, huge.answer]).toEqual([413, { ok: false, error: 'Fichier trop gros.' }]);
  });

  it("keeps an abandoned upload's files an hour, for a retry that sends only what is missing", async () => {
    const lea = await author();
    const book = await smallBook();
    const asked = { bookId: null, name: unique('reprise'), bytes: 50_000, fileCount: book.files.size };
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', asked);
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    await sendManifest(t.value.url, t.value.ticket, book.manifest);
    const [sha, body] = [...book.files][0]!;
    await sendFile(t.value.url, t.value.ticket, sha, body);
    await srv.admin('purge:run');
    expect(await bucketKeys(`${t.value.bookId}/`)).toEqual([`${t.value.bookId}/f/${sha}.webp`]);
    // the retry: the same book (a draft of this account), the file already there not asked again
    const again = await ask<BookTicket>(lea.s, 'book:get-ticket', { ...asked, bookId: t.value.bookId });
    if (!again.ok || !again.value.ok) throw new Error('no ticket');
    expect(again.value.bookId).toBe(t.value.bookId);
    const m = await sendManifest(again.value.url, again.value.ticket, book.manifest);
    expect(m.answer.ok && m.answer.value.missing).not.toContain(sha);
    expect(m.answer.ok && m.answer.value.missing).toHaveLength(book.files.size - 1);
  });

  it('publishes again after the end: the same book, its name taken back while still free', async () => {
    const lea = await author();
    const book = await smallBook();
    const first = await publish(lea, unique('encore'), book);
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${first.bookId}`;
    expect(await ask(lea.s, 'book:list', {})).toEqual({ ok: true, value: [] });
    const again = await publish(lea, first.name, book, first.bookId);
    expect([again.bookId, again.name]).toEqual([first.bookId, first.name]);
    expect(again.expiresAt).toBeGreaterThan(Date.now());
    onlineHere = again.name;
  });

  it('gives 10 tickets an hour per account', async () => {
    const max = await author('Max');
    const answers = [];
    for (let i = 0; i < 11; i++)
      answers.push(
        await refusedWith(max.s, 'book:get-ticket', { bookId: null, name: unique('heure'), bytes: 1000, fileCount: 3 }),
      );
    expect(answers.slice(0, 10).every(a => a === 'accepted')).toBe(true);
    expect(answers[10]).toBe(BOOK_ERRORS.busy);
  });

  it('checks the names 30 a minute per account', async () => {
    const max = await author('Max');
    const answers = [];
    for (let i = 0; i < 31; i++)
      answers.push(await refusedWith(max.s, 'book:check-name', { name: 'pipo', bookId: null }));
    expect(answers.slice(0, 30).every(a => a === 'accepted')).toBe(true);
    expect(answers[30]).toBe(BOOK_ERRORS.names);
  });
});

describe.skipIf(!dbUp)('Ma Petite Histoire: a server full', () => {
  beforeAll(async () => {
    srv = await startServer({ env: { STORAGE_QUOTA_GB: '0.000001' } });
  });
  afterAll(() => srv?.stop());

  it('refuses a new publication at 98 % of the room; the books online are still read', async () => {
    const lea = await author();
    expect(
      await refusedWith(lea.s, 'book:get-ticket', { bookId: null, name: unique('plein'), bytes: 1000, fileCount: 3 }),
    ).toBe(BOOK_ERRORS.full);
    // a book this file published: another file's book may be half sent or swept while this one runs
    expect(onlineHere).toBeDefined();
    expect((await load(`${srv.BOOKS}/${onlineHere!}/manifest.json`)).status).toBe(200);
  });
});

describe.skipIf(!dbUp)('Ma Petite Histoire: a server that publishes no book', () => {
  beforeAll(async () => {
    srv = await startServer({ env: { BOOKS_PUBLIC_URL: '' } });
  });
  afterAll(() => srv?.stop());

  it('says so in hello, at the ticket, in /api/health and services:check', async () => {
    const lea = await author();
    expect(lea.hello.books).toBeNull();
    expect(
      await refusedWith(lea.s, 'book:get-ticket', { bookId: null, name: 'pipo-nuage', bytes: 1000, fileCount: 3 }),
    ).toBe(BOOK_ERRORS.off);
    const health = (await (await load(`${srv.URL}/api/health`)).json()) as { services: { books: string } };
    expect(health.services.books).toBe('off');
    expect(await srv.admin('services:check')).toContain('Livres publiés : non configuré : publication désactivée');
    // 127.0.0.1 is no books host: the API answers there
    expect((await load(`http://127.0.0.1:${new URL(srv.URL).port}/api/health`)).status).toBe(200);
  });
});
