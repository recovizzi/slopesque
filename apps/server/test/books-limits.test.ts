// The publication's limits and its absence (openspec: add-book-app, T-188, T-196), against the built server (dist/):
// the books per account (a republication is not one more), the weight from the configuration, the names checked 30 a
// minute; and a server without BOOKS_PUBLIC_URL: `hello.books` null, a ticket refused with why, /api/health and
// `services:check` saying it.
import { randomBytes } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import sharp from 'sharp';
import { BOOK_ERRORS, bookQuotaError, type BookTicket } from '@slopesque/shared';
import { publishing, sha256, smallBook } from './support/books.js';
import { load } from './support/media.js';
import { ask, dbUp, startServer, type Server } from './support/server.js';

let srv: Server;
const { publish, author, sendManifest, sendFile, commit } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const refusedWith = async (s: Parameters<typeof ask>[0], ev: string, body: unknown) => {
  const r = await ask(s, ev, body);
  return r.ok ? 'accepted' : r.error;
};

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
    // announced light, sent heavy: refused at the commit
    const noise = await sharp(randomBytes(700 * 700 * 3), { raw: { width: 700, height: 700, channels: 3 } })
      .webp({ lossless: true })
      .toBuffer();
    book.files.set(sha256(noise), noise);
    book.manifest.textures.pages[1] = { full: sha256(noise), low: sha256(noise), w: 700, h: 700 };
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', { ...asked, bytes: 50_000 });
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    const m = await sendManifest(t.value.url, t.value.ticket, book.manifest);
    for (const sha of m.answer.ok ? m.answer.value.missing : [])
      await sendFile(t.value.url, t.value.ticket, sha, book.files.get(sha)!);
    expect((await commit(t.value.url, t.value.ticket)).answer).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^2 Mo, 1 au plus/) as unknown,
    });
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
