// A published book's card in the chat (openspec: add-book-app, book-publish « La carte d'un livre dans le chat »),
// against the built server (dist/): `book:send` sends my book online to my room's chat as my message, the card written
// by the server (its title as the message's text, its author, interior pages, cover's thumbnail served on the books
// host, end), never the book's internal id; refused out of a room, for another's book, for a book withdrawn or ended.
// The card follows the book: « Prolonger », a republication under the same name, a new name (offline), « Retirer… »,
// the sweep, `books:delete` (the console), each sent at once to the room being played (`message-updated`) and marked
// rewritten for the devices that keep the chat; an account deleted takes its cards with its messages.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BOOK_ERRORS, DAY, type BookCardView, type MessageOf, type MessageView } from '@slopesque/shared';
import { publishing, smallBook } from './support/books.js';
import { load } from './support/media.js';
import { ask, CONSOLE_MS, dbUp, nextEvent, startServer, type Player, type Server } from './support/server.js';

let srv: Server;
const { publish } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const at = (name: string) => `${srv.BOOKS}/${name}/`;

/** A room where Léa publishes and Hugo reads the chat. */
async function room() {
  const key = await srv.room();
  const lea = await srv.player({ name: 'Léa', join: key });
  const hugo = await srv.player({ name: 'Hugo', join: key });
  return { key, lea, hugo };
}
const added = (p: Player) =>
  nextEvent(p.s, 'message-added', e => e.message.kind === 'book').then(e => e.message as MessageOf<'book'>);
const updated = (p: Player, id: number, ms?: number) =>
  nextEvent(p.s, 'message-updated', e => e.message.id === id, ms).then(e => e.message as MessageOf<'book'>);
const stored = async (id: number) => {
  const [m] = await srv.db<{ data: { book: BookCardView & { id: string; name: string } }; rewritten: boolean }[]>`
    select data, rewritten_at is not null as rewritten from messages where id = ${id}`;
  return m;
};

/** Léa's book online, its card sent by her and seen by Hugo. */
async function shared(name = unique('pipo')) {
  const r = await room();
  const book = await smallBook();
  book.manifest.title = 'Pipo le petit nuage';
  book.manifest.author = 'Tata Léa';
  const online = await publish(r.lea, name, book);
  const seen = added(r.hugo);
  expect(await ask(r.lea.s, 'book:send', { bookId: online.bookId })).toEqual({ ok: true, value: null });
  return { ...r, book, online, card: await seen };
}

describe.skipIf(!dbUp)("Ma Petite Histoire: a book's card in the chat", () => {
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('sends my book online as my message, the card written by the server, without its internal id', async () => {
    const { lea, online, card } = await shared();
    expect(card).toMatchObject({ from: lea.id, kind: 'book', text: 'Pipo le petit nuage', preview: null });
    expect(card.data.book).toEqual({
      url: at(online.name),
      title: 'Pipo le petit nuage',
      author: 'Tata Léa',
      pageCount: 2, // the four page pictures less the two covers
      cover: `${at(online.name)}cover.webp?v=${online.buildHash.slice(0, 16)}`,
      until: online.expiresAt,
      offline: false,
    });
    expect(JSON.stringify(card)).not.toContain(online.bookId);
    expect((await stored(card.id))!.data.book).toMatchObject({ id: online.bookId, name: online.name });
    // the chat read again shows the same card, still without the id
    const page = await ask<{ messages: MessageView[] }>(lea.s, 'chat:list', { before: card.id + 1 });
    const again = page.ok ? page.value.messages.find(m => m.id === card.id) : undefined;
    expect(again?.data).toEqual(card.data);
    // the thumbnail: served on the books host to any origin, small, a WebP
    const cover = await load(card.data.book.cover!);
    expect(cover.status).toBe(200);
    expect(cover.headers.get('content-type')).toBe('image/webp');
    expect(cover.headers.get('cross-origin-resource-policy')).toBe('cross-origin');
    expect((await cover.arrayBuffer()).byteLength).toBeLessThan(50_000);
  });

  it('refuses out of a room, for the book of another, for a book withdrawn or ended', async () => {
    const { lea, hugo } = await room();
    const b = await publish(lea, unique('refus'), await smallBook());
    const away = await srv.player({ code: lea.code });
    expect(await ask(away.s, 'book:send', { bookId: b.bookId })).toEqual({
      ok: false,
      error: "Tu n'es dans aucun salon.",
    });
    expect(await ask(hugo.s, 'book:send', { bookId: b.bookId })).toEqual({ ok: false, error: BOOK_ERRORS.notMine });
    const ended = await publish(lea, unique('fini'), await smallBook());
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${ended.bookId}`;
    expect(await ask(lea.s, 'book:send', { bookId: ended.bookId })).toEqual({ ok: false, error: BOOK_ERRORS.offline });
    expect(await ask(lea.s, 'book:unpublish', { bookId: b.bookId })).toEqual({ ok: true, value: null });
    expect(await ask(lea.s, 'book:send', { bookId: b.bookId })).toEqual({ ok: false, error: BOOK_ERRORS.offline });
    const sent = await srv.db`select id from messages where kind = 'book' and author_id = ${lea.id}`;
    expect(sent).toHaveLength(0);
  });

  it('follows « Prolonger »: the new end, at once', async () => {
    const { lea, hugo, online, card } = await shared();
    await srv.db`update books set expires_at = now() + interval '2 days' where id = ${online.bookId}`;
    const seen = updated(hugo, card.id);
    const extended = await ask<{ expiresAt: number }>(lea.s, 'book:extend', { bookId: online.bookId });
    expect(extended.ok).toBe(true);
    const until = extended.ok ? extended.value.expiresAt : 0;
    expect((await seen).data.book).toMatchObject({ until, offline: false });
    expect(Math.abs(until - Date.now() - 30 * DAY)).toBeLessThan(60_000);
    expect(await stored(card.id)).toMatchObject({ rewritten: true });
  });

  it('follows a republication under the same name: its title, author and cover', async () => {
    const { lea, hugo, book, online, card } = await shared();
    book.manifest.title = 'Pipo et la pluie';
    book.manifest.author = 'Léa';
    const seen = updated(hugo, card.id);
    const again = await publish(lea, online.name, book, online.bookId);
    const b = (await seen).data.book;
    expect(b).toMatchObject({ title: 'Pipo et la pluie', author: 'Léa', url: at(online.name), offline: false });
    expect(b.cover).toBe(`${at(online.name)}cover.webp?v=${again.buildHash.slice(0, 16)}`);
    expect(b.cover).not.toBe(card.data.book.cover);
    expect((await load(b.cover!)).status).toBe(200);
  });

  it('turns offline when the book moves to another name: the old address leads to it no more', async () => {
    const { lea, hugo, book, online, card } = await shared();
    const seen = updated(hugo, card.id);
    await publish(lea, unique('ailleurs'), book, online.bookId);
    expect((await seen).data.book).toMatchObject({ offline: true, cover: null, url: at(online.name) });
    expect((await load(card.data.book.cover!)).status).toBe(404);
  });

  it('turns offline when withdrawn, at once; a card already offline stays so', async () => {
    const { lea, hugo, online, card } = await shared();
    const seen = updated(hugo, card.id);
    expect(await ask(lea.s, 'book:unpublish', { bookId: online.bookId })).toEqual({ ok: true, value: null });
    expect((await seen).data.book).toMatchObject({ offline: true, cover: null, title: 'Pipo le petit nuage' });
    expect(await stored(card.id)).toMatchObject({ rewritten: true });
    expect((await load(card.data.book.cover!)).status).toBe(404);
  });

  it('turns offline at the sweep of an ended book, the room being played told', async () => {
    const { hugo, online, card } = await shared();
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${online.bookId}`;
    const seen = updated(hugo, card.id, CONSOLE_MS);
    expect(await srv.admin('purge:run')).toMatch(/[1-9]\d* livre\(s\) supprimé\(s\)/);
    expect((await seen).data.book).toMatchObject({ offline: true, cover: null });
  });

  it('turns offline when the console deletes the book', async () => {
    const { hugo, online, card } = await shared();
    const seen = updated(hugo, card.id, CONSOLE_MS);
    expect(await srv.admin('books:delete', online.name, '--yes')).toContain(
      'Carte hors ligne dans 1 message(s) du chat.',
    );
    expect((await seen).data.book).toMatchObject({ offline: true, cover: null });
  });

  it('goes with its author when the console deletes the account', async () => {
    const { lea, card } = await shared();
    expect(await srv.admin('accounts:delete', lea.id, '--yes')).toContain('effacé');
    expect(await stored(card.id)).toBeUndefined();
  });

  it("never follows another book that takes an ended book's name", async () => {
    const { key, hugo, online, card } = await shared();
    const max = await srv.player({ name: 'Max', join: key });
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${online.bookId}`;
    const seen = updated(hugo, card.id);
    await publish(max, online.name, await smallBook());
    expect((await seen).data.book).toMatchObject({ offline: true, cover: null });
  });
});
