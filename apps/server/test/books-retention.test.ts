// The published books' 30 days and their console (openspec: add-book-app, data-retention, admin-console; T-186, T-189,
// T-195c), against the built server (dist/): a book ended is purged — row and files — by the retention's pass
// (`purge:run` says how many); its name is free at the very hour it ends; the files of an upload abandoned and of a
// deleted account are swept, never those of a book online; `books:list|show|delete|stats`, `services:check` and
// /api/health; and a storage that does not answer: the book's page 503, the rest going on.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { BookTicket } from '@slopesque/shared';
import { bucketKeys, publishing, smallBook } from './support/books.js';
import { load } from './support/media.js';
import { ask, dbUp, startServer, type Server } from './support/server.js';

let srv: Server;
const { publish, author, sendManifest, sendFile } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const ended = (bookId: string) =>
  srv.db`update books set expires_at = now() - interval '1 minute' where id = ${bookId}`;

describe.skipIf(!dbUp)('Ma Petite Histoire: the 30 days of a published book', () => {
  beforeAll(async () => {
    // an abandoned upload's files wait no time for a retry here
    srv = await startServer({ env: { BOOKS_UPLOAD_KEEP_MS: '0' } });
  });
  afterAll(() => srv?.stop());

  it('purges a book ended, its row and its files; a book online keeps its own', async () => {
    const lea = await author();
    const old = await publish(lea, unique('vieux'), await smallBook());
    const young = await publish(lea, unique('jeune'), await smallBook());
    const youngKeys = await bucketKeys(`${young.bookId}/`);
    // 10 textures, the manifest, the preview, the cover's thumbnail
    expect(await bucketKeys(`${old.bookId}/`)).toHaveLength(13);
    await ended(old.bookId);
    expect(await srv.admin('purge:run')).toMatch(/[1-9]\d* livre\(s\) supprimé\(s\)/);
    expect(await srv.db`select 1 from books where id = ${old.bookId}`).toHaveLength(0);
    expect(await bucketKeys(`${old.bookId}/`)).toEqual([]);
    expect(await bucketKeys(`${young.bookId}/`)).toEqual(youngKeys);
    expect((await load(`${srv.BOOKS}/${young.name}/`)).status).toBe(200);
  });

  it('frees a name at the very hour its book ends, before the sweep', async () => {
    const name = unique('repris');
    const lea = await publish(await author('Léa'), name, await smallBook());
    await ended(lea.bookId);
    const max = await publish(await author('Max'), name, await smallBook());
    expect(max.bookId).not.toBe(lea.bookId);
    expect(await srv.db`select 1 from books where id = ${lea.bookId}`).toHaveLength(0);
    const page = await load(`${srv.BOOKS}/${name}/manifest.json`);
    expect(((await page.json()) as { build: { hash: string } }).build.hash).toBe(max.buildHash);
    await srv.admin('purge:run');
    expect(await bucketKeys(`${lea.bookId}/`)).toEqual([]);
  });

  it("sweeps an abandoned upload's files and a deleted account's books", async () => {
    const lea = await author();
    const book = await smallBook();
    const t = await ask<BookTicket>(lea.s, 'book:get-ticket', {
      bookId: null,
      name: unique('abandon'),
      bytes: 50_000,
      fileCount: book.files.size,
    });
    if (!t.ok || !t.value.ok) throw new Error('no ticket');
    await sendManifest(t.value.url, t.value.ticket, book.manifest);
    const [sha, body] = [...book.files][0]!;
    await sendFile(t.value.url, t.value.ticket, sha, body);
    expect(await bucketKeys(`${t.value.bookId}/`)).toHaveLength(1);
    const max = await author('Max');
    const his = await publish(max, unique('a-max'), await smallBook());
    expect(await srv.admin('accounts:delete', max.id, '--yes')).not.toContain('Erreur');
    expect(await srv.db`select 1 from books where id = ${his.bookId}`).toHaveLength(0);
    expect((await load(`${srv.BOOKS}/${his.name}/`)).status).toBe(404);
    await srv.admin('purge:run');
    expect(await bucketKeys(`${t.value.bookId}/`)).toEqual([]);
    expect(await bucketKeys(`${his.bookId}/`)).toEqual([]);
  });

  // each command is a process of its own that starts the application: a few per test
  describe('the console', () => {
    const published = async () => publish(await author('Léa'), unique('console'), await smallBook());

    it('lists the books online, with their dates, whole or of an account', async () => {
      const lea = await author('Léa');
      const b = await publish(lea, unique('console'), await smallBook());
      const listed = await srv.admin('books:list');
      expect(listed).toContain(b.name);
      expect(listed).toMatch(/publié le .+, jusqu'au /);
      // the interior pages as the studio counts them, then the page pictures (covers included)
      expect(listed).toContain('2 pages, 4 images de page');
      expect(await srv.admin('books:list', '--account', lea.id)).toContain(`${srv.BOOKS}/${b.name}/`);
    });

    it('lists the books ending within 7 days only with --expiring', async () => {
      const b = await published();
      expect(await srv.admin('books:list', '--expiring')).not.toContain(b.name);
      await srv.db`update books set expires_at = now() + interval '2 days' where id = ${b.bookId}`;
      expect(await srv.admin('books:list', '--expiring')).toContain(b.name);
    });

    it('shows a book by its name, with the weight of its files by kind', async () => {
      const b = await published();
      const shown = await srv.admin('books:show', b.name);
      expect(shown).toContain(`identifiant : ${b.bookId}`);
      expect(shown).toContain('auteur : Léa');
      expect(shown).toContain('2 pages, 4 images de page');
      for (const kind of ['10 texture', '1 manifest', '1 og', '1 cover'])
        expect(shown).toMatch(new RegExp(`${kind} \\(\\d+\\.\\d Mo\\)`));
    });

    it('shows a book by its id', async () => {
      const b = await published();
      expect(await srv.admin('books:show', b.bookId)).toContain(`identifiant : ${b.bookId}`);
    });

    it('says no book is online under an unknown name, even one that looks like an id', async () => {
      expect(await srv.admin('books:show', 'personne-ici')).toContain('Aucun livre en ligne sous ce nom.');
      expect(await srv.admin('books:show', '-'.repeat(36))).toContain('Aucun livre en ligne sous ce nom.');
    });

    it('counts the books and says the state of the publication', async () => {
      await published();
      const stats = await srv.admin('books:stats');
      expect(stats).toMatch(/En ligne : \d+ livre\(s\)/);
      expect(stats).toContain('Livres publiés : configuré');
      expect(await srv.admin('services:check')).toContain('Livres publiés : configuré');
    });

    it('deletes a book at once: row, files, name, a line in the log', async () => {
      const b = await published();
      expect(await srv.admin('books:delete', b.name, '--yes')).toContain('Livre supprimé');
      expect(await srv.db`select 1 from admin_log where command = 'books:delete' and target = ${b.name}`).toHaveLength(
        1,
      );
      expect((await load(`${srv.BOOKS}/${b.name}/`)).status).toBe(404);
      expect(await bucketKeys(`${b.bookId}/`)).toEqual([]);
      expect(await srv.admin('books:delete', b.name, '--yes')).toContain('Aucun livre en ligne sous ce nom.');
    });

    it('keeps the publication ok in the health check', async () => {
      const health = (await (await load(`${srv.URL}/api/health`)).json()) as { services: { books: string } };
      expect(health.services.books).toBe('ok');
    });
  });
});

describe.skipIf(!dbUp)('Ma Petite Histoire: the storage down', () => {
  let name = '';
  beforeAll(async () => {
    srv = await startServer();
    name = (await publish(await author(), unique('en-panne'), await smallBook())).name;
    await srv.stop();
    // the same database, a storage that does not answer
    srv = await startServer({ env: { S3_ENDPOINT: 'http://127.0.0.1:9' } });
  });
  afterAll(() => srv?.stop());

  it("answers 503 for a book's page, the API going on", async () => {
    const r = await load(`${srv.BOOKS}/${name}/`);
    expect(r.status).toBe(503);
    const headers = [...r.headers.entries()].map(([k, v]) => `${k}: ${v}`).join('\n');
    const text = await r.text();
    expect(text).toContain('Livre momentanément indisponible.');
    expect(`${headers}\n${text}`).not.toMatch(/slopesque/i);
    const health = (await (await load(`${srv.URL}/api/health`)).json()) as { services: { books: string } };
    expect(health.services.books).toBe('down');
    expect((await srv.player()).hello.books).not.toBeNull();
  });
});
