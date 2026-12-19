// Slopesque's previews follow the book (openspec: add-book-app, book-publish « Les aperçus de Slopesque suivent le
// livre »), against the built server (dist/): a book's address that stops leading to it — withdrawn, ended and swept,
// its expired name taken, left for another name, `books:delete`, `accounts:delete` — loses its previews kept in Redis
// (every form of the address) and the preview of every chat message leading to it, in every room, the room being
// played told at once (`message-updated`); a link to another book whose name starts the same, to another site, keeps
// its preview; a republication under the same name only forgets the Redis key; without Redis, the withdraw still
// works. In development the books' address is an IP (no real preview exists): the messages here carry one written
// in the database, as the server keeps a preview.
import { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LinkPreview, MessageView } from '@slopesque/shared';
import { publishing, smallBook } from './support/books.js';
import {
  ask,
  CONSOLE_MS,
  dbUp,
  nextEvent,
  startServer,
  TEST_REDIS_URL,
  type Player,
  type Server,
} from './support/server.js';

let srv: Server;
let redis: Redis;
const { publish } = publishing(() => srv);
const unique = (base: string) => `${base}-${Math.random().toString(36).slice(2, 8)}`;
const at = (name: string, rest = '/') => `${srv.BOOKS}/${name}${rest}`;
const preview = (url: string): LinkPreview => ({
  kind: 'card',
  url,
  site: 'Ma Petite Histoire',
  title: 'Pipo le petit nuage',
  text: null,
  image: null,
  videoId: null,
});

/** A room where Léa publishes and Hugo reads the chat. */
async function room() {
  const key = await srv.room();
  const lea = await srv.player({ name: 'Léa', join: key });
  const hugo = await srv.player({ name: 'Hugo', join: key });
  const [r] = await srv.db<{ id: string }[]>`select id from rooms where key = ${key}`;
  return { key, roomId: r!.id, lea, hugo };
}
/** A message of `author` whose first link's preview is `url`'s, as the server writes it (`data`: more of its own). */
async function posted(roomId: string, author: Player, url: string, data: Record<string, unknown> = {}) {
  const [m] = await srv.db<{ id: string }[]>`insert into messages (room_id, author_id, kind, text, data)
    values (${roomId}, ${author.id}, 'text', ${`Lis ${url}`}, ${srv.db.json({ ...data, preview: preview(url) })})
    returning id`;
  return Number(m!.id); // a bigserial, read as text
}
const stored = async (id: number) => {
  const [m] = await srv.db<{ data: { preview?: LinkPreview } | null; rewritten: boolean }[]>`
    select data, rewritten_at is not null as rewritten from messages where id = ${id}`;
  return m!;
};
const hasPreview = async (id: number) => (await stored(id)).data?.preview !== undefined;
/** The message as Hugo's panel gets it again, without its preview. */
const updated = (p: Player, id: number, ms?: number) =>
  nextEvent(p.s, 'message-updated', e => e.message.id === id, ms).then(e => e.message as MessageView);

/** Previews kept in Redis for these addresses, as the server keeps them (a minute here). */
async function kept(urls: string[]) {
  for (const url of urls) await redis.set(`link-preview:${url}`, JSON.stringify({ p: preview(url) }), 'PX', 60_000);
}
const left = async (urls: string[]) =>
  (await Promise.all(urls.map(u => redis.exists(`link-preview:${u}`)))).map(n => n === 1);
const forms = (name: string) => [
  at(name),
  at(name, ''),
  at(name, '/#page-3'),
  at(name, '/?from=chat'),
  at(name, '/og.jpg?v=abc'),
  at(name, '/').replace('http://', 'HTTP://'),
];

describe.skipIf(!dbUp || !TEST_REDIS_URL)("Ma Petite Histoire: a book's previews follow it", () => {
  beforeAll(async () => {
    srv = await startServer();
    redis = new Redis(TEST_REDIS_URL!);
  });
  afterAll(async () => {
    redis?.disconnect();
    await srv?.stop();
  });

  it('withdrawn: its previews go from every room and Redis, the others stay', async () => {
    const { roomId, lea, hugo } = await room();
    const elsewhere = await room();
    const name = unique('pipo');
    const b = await publish(lea, name, await smallBook());
    await publish(lea, `${name}-2`, await smallBook());
    const mine = await posted(roomId, hugo, at(name));
    const short = await posted(roomId, hugo, at(name, ''), { mentions: [{ at: 0, len: 4, id: lea.id }] });
    const prefix = await posted(roomId, hugo, at(`${name}-2`));
    const other = await posted(roomId, hugo, `https://other.example/${name}/`);
    const away = await posted(elsewhere.roomId, elsewhere.hugo, at(name, '/#page-3'));
    await kept([...forms(name), at(`${name}-2`), `https://other.example/${name}/`]);
    const seen = Promise.all([updated(hugo, mine), updated(hugo, short), updated(elsewhere.hugo, away)]);
    expect(await ask(lea.s, 'book:unpublish', { bookId: b.bookId })).toEqual({ ok: true, value: null });
    const views = await seen;
    expect(views.map(m => m.preview)).toEqual([null, null, null]);
    expect(views[0]!.text).toBe(`Lis ${at(name)}`);
    expect(await Promise.all([mine, short, away].map(hasPreview))).toEqual([false, false, false]);
    expect((await stored(short)).data).toEqual({ mentions: [{ at: 0, len: 4, id: lea.id }] });
    expect((await stored(mine)).data).toBeNull();
    expect((await stored(mine)).rewritten).toBe(true); // a device that kept it gets it again at its next join
    expect(await Promise.all([prefix, other].map(hasPreview))).toEqual([true, true]);
    expect(await left(forms(name))).toEqual(forms(name).map(() => false));
    expect(await left([at(`${name}-2`), `https://other.example/${name}/`])).toEqual([true, true]);
  });

  it('ended and swept: its previews go, the room being played told', async () => {
    const { roomId, lea, hugo } = await room();
    const name = unique('fini');
    const b = await publish(lea, name, await smallBook());
    const id = await posted(roomId, hugo, at(name));
    await kept([at(name)]);
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${b.bookId}`;
    const seen = updated(hugo, id, CONSOLE_MS);
    expect(await srv.admin('purge:run')).toMatch(/[1-9]\d* livre\(s\) supprimé\(s\)/);
    expect((await seen).preview).toBeNull();
    expect(await hasPreview(id)).toBe(false);
    expect(await left([at(name)])).toEqual([false]);
  });

  it("a name taken from an ended book: no message shows the old book's preview", async () => {
    const { key, roomId, lea, hugo } = await room();
    const max = await srv.player({ name: 'Max', join: key });
    const name = unique('repris');
    const old = await publish(lea, name, await smallBook());
    const id = await posted(roomId, hugo, at(name));
    await kept([at(name)]);
    await srv.db`update books set expires_at = now() - interval '1 minute' where id = ${old.bookId}`;
    const seen = updated(hugo, id);
    await publish(max, name, await smallBook());
    expect((await seen).preview).toBeNull();
    expect(await hasPreview(id)).toBe(false);
    expect(await left([at(name)])).toEqual([false]);
  });

  it('published again under a new name: the old name loses its previews, the new one its kept key', async () => {
    const { roomId, lea, hugo } = await room();
    const [before, after] = [unique('avant'), unique('apres')];
    const b = await publish(lea, before, await smallBook());
    const id = await posted(roomId, hugo, at(before));
    await kept([at(before), at(after)]); // the new name's page read while it was free
    const seen = updated(hugo, id);
    await publish(lea, after, await smallBook(), b.bookId);
    expect((await seen).preview).toBeNull();
    expect(await left([at(before), at(after)])).toEqual([false, false]);
  });

  it('published again under the same name: the messages keep their preview, the kept key goes', async () => {
    const { roomId, lea, hugo } = await room();
    const name = unique('meme');
    const b = await publish(lea, name, await smallBook());
    const id = await posted(roomId, hugo, at(name));
    await kept([at(name)]);
    await publish(lea, name, await smallBook(), b.bookId);
    expect(await left([at(name)])).toEqual([false]);
    expect(await stored(id)).toMatchObject({ data: { preview: preview(at(name)) }, rewritten: false });
  });

  it('books:delete: the room being played sees the preview go', async () => {
    const { roomId, lea, hugo } = await room();
    const name = unique('console');
    await publish(lea, name, await smallBook());
    const id = await posted(roomId, hugo, at(name, '/og.jpg'));
    await kept([at(name)]);
    const seen = updated(hugo, id, CONSOLE_MS);
    expect(await srv.admin('books:delete', name, '--yes')).toContain('Aperçu retiré de 1 message(s) du chat.');
    expect((await seen).preview).toBeNull();
    expect(await left([at(name)])).toEqual([false]);
  });

  it("accounts:delete: the previews of each of the account's books go", async () => {
    const { roomId, lea, hugo } = await room();
    const [one, two] = [unique('compte'), unique('compte')];
    await publish(lea, one, await smallBook());
    await publish(lea, two, await smallBook());
    const ids = [await posted(roomId, hugo, at(one)), await posted(roomId, hugo, at(two, '/?x=1'))];
    await kept([at(one), at(two)]);
    const seen = Promise.all(ids.map(id => updated(hugo, id, CONSOLE_MS)));
    expect(await srv.admin('accounts:delete', lea.id, '--yes')).toContain('effacé');
    expect((await seen).map(m => m.preview)).toEqual([null, null]);
    expect(await Promise.all(ids.map(hasPreview))).toEqual([false, false]);
    expect(await left([at(one), at(two)])).toEqual([false, false]);
  });
});

describe.skipIf(!dbUp)("Ma Petite Histoire: a book's previews without Redis", () => {
  beforeAll(async () => {
    srv = await startServer({ env: { REDIS_URL: '' } });
  });
  afterAll(() => srv?.stop());

  it('withdraws the book and takes the preview off the chat all the same', async () => {
    const { roomId, lea, hugo } = await room();
    const name = unique('sans-redis');
    const b = await publish(lea, name, await smallBook());
    const id = await posted(roomId, hugo, at(name));
    const seen = updated(hugo, id);
    expect(await ask(lea.s, 'book:unpublish', { bookId: b.bookId })).toEqual({ ok: true, value: null });
    expect((await seen).preview).toBeNull();
    expect(await hasPreview(id)).toBe(false);
  });
});
