// The publication's tests: a small built book (its files by fingerprint) and a server in memory — the ticket's
// intent answered through the faked net (testing/net.ts `answerTo`), the HTTP routes as a BookHttp — that keeps the
// files it received per book, answers the manifest with the missing ones, and can expire a ticket, refuse a file, take
// the name at the commit, lose the connection, or hold a file until the test lets it go.
import { fixtureManifest, squareBook } from '@slopesque/book/fixtures';
import { BOOK_ERRORS, type BookOnline } from '@slopesque/shared';
import { answerTo } from '../../../testing/net';
import type { BuiltBook } from '../export';
import { NoAnswer, type BookHttp } from './upload';

export const BOOK_ID = '7d1e2c3b-4a5f-4e6d-8c7b-9a0b1c2d3e4f';
export const API = 'http://api.test/api/books/upload';
export const ORIGIN = 'http://livres.test';
const DAY = 86_400_000;

const sha = (i: number) => i.toString(16).padStart(64, '0');

/** A book of four pages, its spine and endpaper: ten textures of `size` bytes each. */
export function builtBook(size = 1000): BuiltBook {
  const files = new Map<string, { kind: 'texture'; blob: Blob }>();
  const texture = (i: number) => {
    for (const k of [2 * i, 2 * i + 1])
      files.set(sha(k + 1), { kind: 'texture', blob: new Blob([new Uint8Array(size)]) });
    return { full: sha(2 * i + 1), low: sha(2 * i + 2), w: 64, h: 64 };
  };
  const pages = [0, 1, 2, 3].map(texture);
  const manifest = fixtureManifest({ pages, spine: texture(4), endpapers: [] });
  return { book: squareBook().book, manifest, files, bytes: files.size * size };
}

export interface FakeServer {
  http: BookHttp;
  /** Every step, in order: `ticket`, `manifest`, `file <n>` (the file's number), `commit`. */
  calls: string[];
  /** The tickets asked (their bodies). */
  tickets: { bookId: string | null; name: string; bytes: number; fileCount: number }[];
  /** The next manifest answers that the ticket expired. */
  expireNext(): void;
  /** The next commit finds the name taken. */
  takeNext(): void;
  /** The connection lost once, after `n` more files. */
  dropAfter(n: number): void;
  /** The next file waits for `release()`. */
  holdNext(): { release(): void };
  /** The server's answers of the ticket and the commit. */
  online(name: string): BookOnline;
}

/** Answers the faked net's `book:get-ticket` too (call after `resetNet()`). */
export function fakeServer(built: BuiltBook, now = Date.now()): FakeServer {
  const stored = new Map<string, Set<string>>();
  const calls: string[] = [];
  const tickets: FakeServer['tickets'] = [];
  const books = new Map<string, string>(); // ticket → book id
  let expire = false,
    take = false,
    drop: number | null = null,
    hold: Promise<void> | null = null;
  const has = (t: string) => stored.get(books.get(t) ?? '') ?? new Set<string>();
  const online = (name: string): BookOnline => ({
    bookId: BOOK_ID,
    name,
    title: built.book.title,
    url: `${ORIGIN}/${name}/`,
    bytes: built.bytes,
    publishedAt: now,
    expiresAt: now + 30 * DAY,
    buildHash: 'b'.repeat(64),
  });
  answerTo('book:get-ticket', raw => {
    const body = raw as FakeServer['tickets'][number];
    tickets.push(body);
    calls.push('ticket');
    const t = `ticket-${tickets.length}`;
    const bookId = body.bookId ?? BOOK_ID;
    books.set(t, bookId);
    if (!stored.has(bookId)) stored.set(bookId, new Set());
    return { ok: true, value: { ok: true, ticket: t, bookId, name: body.name, url: API } };
  });
  const missing = (t: string) => [...built.files.keys()].filter(s => !has(t).has(s));
  const http: BookHttp = {
    async manifest(t) {
      calls.push('manifest');
      if (expire) {
        expire = false;
        return { ok: false, error: BOOK_ERRORS.ticket };
      }
      return { ok: true, value: { missing: missing(t.ticket) } };
    },
    async file(t, s, _blob, signal) {
      if (drop !== null) {
        if (drop === 0) {
          drop = null;
          throw new NoAnswer('dropped');
        }
        drop--;
      }
      if (hold) {
        const waiting = hold;
        hold = null;
        await new Promise<void>((resolve, reject) => {
          void waiting.then(resolve);
          signal.addEventListener('abort', () => reject(signal.reason));
        });
      }
      calls.push(`file ${parseInt(s, 16)}`);
      has(t.ticket).add(s);
      return { ok: true, value: null };
    },
    async commit(t) {
      calls.push('commit');
      if (take) {
        take = false;
        return { ok: true, value: { reason: 'taken' } };
      }
      const left = missing(t.ticket);
      if (left.length) return { ok: true, value: { reason: 'missing', missing: left } };
      const name = tickets.at(-1)?.name ?? '';
      return { ok: true, value: online(name) };
    },
  };
  return {
    http,
    calls,
    tickets,
    expireNext: () => void (expire = true),
    takeNext: () => void (take = true),
    dropAfter: n => void (drop = n),
    holdNext: () => {
      let release = () => {};
      hold = new Promise<void>(r => (release = r));
      return { release: () => release() };
    },
    online,
  };
}

/** `fetch` as the browser's, its upload routes answered by `server` (the ticket read from `X-Ticket`). */
export function fakeFetch(server: FakeServer) {
  return async (url: string, init: RequestInit): Promise<Response> => {
    const headers = new Headers(init.headers);
    const t = { ticket: headers.get('x-ticket') ?? '', url: API };
    const signal = init.signal ?? new AbortController().signal;
    const answer = url.endsWith('/manifest')
      ? await server.http.manifest(t, String(init.body), signal)
      : url.includes('/files/')
        ? await server.http.file(t, url.slice(url.lastIndexOf('/') + 1), new Blob(), signal)
        : await server.http.commit(t, signal);
    return new Response(JSON.stringify(answer), { headers: { 'content-type': 'application/json' } });
  };
}
