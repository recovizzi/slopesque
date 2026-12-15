// The publication's flow against a server in memory (book-publish « Envoi par HTTP, seuls les fichiers manquants »,
// « Progression, annulation et reprise », « Premier arrivé parmi les livres en ligne »; TS-PUB-05, TS-PUB-07,
// TS-PUB-11, TS-PUB-20, TS-PUB-23): the weight refused before anything goes; a ticket, the manifest, only the missing
// files, the commit; a resume after a cut sends only what is still missing; an expired ticket asked again; the name
// refused at the ticket or taken at the commit; the server's refusals said as they are.
import { BOOK_ERRORS } from '@slopesque/shared';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { answerTo, resetNet, sent } from '../../../testing/net';
import { publishBook, PublishError } from './flow';
import { BOOK_ID, builtBook, fakeServer } from './test-support';
import { NoAnswer } from './upload';

vi.mock('../../../app/net', () => import('../../../testing/net').then(m => m.fakeNet));

const MB = 1024 * 1024;
const files = (calls: string[]) => calls.filter(c => c.startsWith('file'));

beforeEach(() => resetNet());

describe('publishBook', () => {
  it('asks a ticket, sends the manifest, every missing file with its progress, then commits', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    const progress: [number, number][] = [];
    let ticketed = '';
    const r = await publishBook({
      built,
      bookId: null,
      name: 'pipo-le-nuage',
      maxBytes: 60 * MB,
      signal: new AbortController().signal,
      http: server.http,
      ticketed: id => (ticketed = id),
      sending: (s, t) => progress.push([s, t]),
    });
    expect(r).toEqual({ kind: 'online', online: server.online('pipo-le-nuage') });
    expect(ticketed).toBe(BOOK_ID);
    expect(server.tickets[0]).toMatchObject({ bookId: null, name: 'pipo-le-nuage', fileCount: 10 });
    expect(server.tickets[0]!.bytes).toBeGreaterThan(built.bytes);
    expect(server.calls[0]).toBe('ticket');
    expect(server.calls[1]).toBe('manifest');
    expect(files(server.calls)).toHaveLength(10);
    expect(server.calls.at(-1)).toBe('commit');
    expect(progress[0]).toEqual([0, 10_000]);
    expect(progress.at(-1)).toEqual([10_000, 10_000]);
  });

  it('refuses a book over the limit before asking anything', async () => {
    const built = builtBook(MB);
    const server = fakeServer(built);
    const job = { built, bookId: null, name: 'lourd', maxBytes: 5 * MB, signal: new AbortController().signal };
    await expect(publishBook({ ...job, http: server.http })).rejects.toThrow(/^11 Mo, 5 au plus/);
    expect(sent).toEqual([]);
  });

  it('after a cut, sends again only what the server still misses, under the same id', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    const job = { built, name: 'pipo-le-nuage', maxBytes: 60 * MB, http: server.http };
    server.dropAfter(4);
    await expect(publishBook({ ...job, bookId: null, signal: new AbortController().signal })).rejects.toThrow(NoAnswer);
    expect(files(server.calls)).toHaveLength(4);
    server.calls.length = 0;
    const r = await publishBook({ ...job, bookId: BOOK_ID, signal: new AbortController().signal });
    expect(r.kind).toBe('online');
    expect(server.tickets[1]?.bookId).toBe(BOOK_ID);
    expect(files(server.calls)).toHaveLength(6);
  });

  it('stops at once when cancelled, nothing committed', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    const stop = new AbortController();
    const held = server.holdNext();
    const run = publishBook({
      built,
      bookId: null,
      name: 'pipo',
      maxBytes: 60 * MB,
      signal: stop.signal,
      http: server.http,
    });
    await vi.waitFor(() => expect(server.calls).toContain('manifest'));
    stop.abort(new DOMException('stopped', 'AbortError'));
    held.release();
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
    expect(server.calls).not.toContain('commit');
  });

  it('asks another ticket once when the first expired on the way', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    server.expireNext();
    const r = await publishBook({
      built,
      bookId: null,
      name: 'pipo-le-nuage',
      maxBytes: 60 * MB,
      signal: new AbortController().signal,
      http: server.http,
    });
    expect(r.kind).toBe('online');
    expect(server.tickets.map(t => t.bookId)).toEqual([null, BOOK_ID]);
  });

  it('says the name refused at the ticket, and the name taken at the commit (the files wait)', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    const job = { built, bookId: null, maxBytes: 60 * MB, http: server.http, signal: new AbortController().signal };
    answerTo('book:get-ticket', () => ({ ok: true, value: { ok: false, name: 'pipo', reason: 'taken' } }));
    expect(await publishBook({ ...job, name: 'Pipo' })).toEqual({ kind: 'name', name: 'pipo', reason: 'taken' });

    const again = fakeServer(built);
    again.takeNext();
    expect(await publishBook({ ...job, http: again.http, name: 'la-foret' })).toEqual({ kind: 'taken' });
    again.calls.length = 0;
    expect((await publishBook({ ...job, http: again.http, bookId: BOOK_ID, name: 'la-foret-2' })).kind).toBe('online');
    expect(files(again.calls)).toEqual([]);
  });

  it('says the server’s refusals as it gives them', async () => {
    const built = builtBook();
    const server = fakeServer(built);
    const job = { built, bookId: null, name: 'pipo', maxBytes: 60 * MB, signal: new AbortController().signal };
    answerTo('book:get-ticket', () => ({ ok: false, error: BOOK_ERRORS.rights }));
    const refused = publishBook({ ...job, http: server.http });
    await expect(refused).rejects.toThrow(PublishError);
    await expect(refused).rejects.toThrow(BOOK_ERRORS.rights);
  });
});
