// « Mes livres en ligne » (book-publish « Mes livres en ligne », « Prolonger », « Retirer un livre »; F-145b, F-145c,
// F-149b): my account's books online as the server lists them — a book published from another device too —, read when
// the output opens; « Prolonger » and « Retirer… » change the list at once, and the record of the book here when the
// device has it: the open book through « Terminer » (never « modifié depuis »), another one through the store (its lock
// taken; a book open in another panel keeps its record until it is published again). The open book's record follows the
// server's list as it is read (prolonged elsewhere, withdrawn elsewhere). A record that cannot be written here is said
// (a toast), never as a failure of what the server did.
import type { Book } from '@slopesque/book';
import { BOOK_ERRORS, type BookOnline } from '@slopesque/shared';
import { useEffect, useEffectEvent, useState } from 'react';
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { useFinish, type FinishContext } from '../finish/context';
import { localTime } from './hosting';
import { LOCAL_NOT_RECORDED } from './words';
import { withdrawBook } from './withdraw';

type Copy = NonNullable<Book['publish']>;
export type Mine = { kind: 'loading' } | { kind: 'failed'; message: string } | { kind: 'ok'; books: BookOnline[] };

const iso = (ms: number) => new Date(ms).toISOString();
/** Minutes of difference under which two ends are the same (the clocks' skew). */
const SAME_END_MS = 60_000;

/** Says that a record could not be written here. */
const notRecorded = () => useStore.getState().fail(LOCAL_NOT_RECORDED);

/** The record of the book whose server id is `bookId` changed here (the open book, or one of the store); rejects when
 *  one could not be written (the others are). */
async function syncLocal(finish: FinishContext, bookId: string, change: (p: Copy) => Copy) {
  const open = finish.session.s.getState().book.publish;
  if (open?.bookId === bookId) return finish.amend({ publish: change(open) });
  const metas = await finish.store.list();
  let failed: unknown = null;
  for (const m of metas) {
    const p = m.publish;
    if (p.bookId !== bookId || p.name === null || p.at === null || p.expiresAt === null || p.buildHash === null)
      continue;
    const record = { bookId, name: p.name, lastAt: p.at, lastBuildHash: p.buildHash, expiresAt: p.expiresAt };
    await finish.store.setPublish(m.id, change(record)).catch((e: unknown) => (failed = e));
  }
  if (failed) throw failed;
}

/** Offline from now: « Hors ligne depuis le … », « Publier de nouveau » under the same name if it is still free. */
const offline = (p: Copy): Copy => ({ ...p, expiresAt: iso(Date.now()) });
const endsAt =
  (ms: number) =>
  (p: Copy): Copy => ({ ...p, expiresAt: iso(localTime(ms)) });

/** The open book's record set right against the list just read. */
function followList(finish: FinishContext, books: readonly BookOnline[]) {
  const p = finish.session.s.getState().book.publish;
  if (!p || Date.parse(p.expiresAt) <= Date.now()) return;
  const there = books.find(b => b.bookId === p.bookId);
  if (!there) return void finish.amend({ publish: offline(p) }).catch(notRecorded);
  if (Math.abs(localTime(there.expiresAt) - Date.parse(p.expiresAt)) > SAME_END_MS)
    void finish.amend({ publish: endsAt(there.expiresAt)(p) }).catch(notRecorded);
}

export function useMyBooks() {
  const finish = useFinish();
  const [mine, setMine] = useState<Mine>({ kind: 'loading' });
  const [round, setRound] = useState(0);
  const conn = useStore(s => s.conn);
  const listed = useEffectEvent((books: readonly BookOnline[]) => followList(finish, books));
  useEffect(() => {
    if (conn !== 'ok') return;
    let live = true;
    void request('book:list', {}).then(r => {
      if (!live) return;
      setMine(r.ok ? { kind: 'ok', books: r.value } : { kind: 'failed', message: r.error });
      if (r.ok) listed(r.value);
    });
    return () => {
      live = false;
    };
  }, [conn, round]);

  const books = mine.kind === 'ok' ? mine.books : null;
  const set = (next: (b: BookOnline[]) => BookOnline[]) =>
    setMine(m => (m.kind === 'ok' ? { kind: 'ok', books: next(m.books) } : m));
  const drop = (bookId: string) => set(bs => bs.filter(b => b.bookId !== bookId));
  const fail = (e: string) => useStore.getState().fail(e);

  /** « Prolonger »: online again for the whole duration from now, nothing sent. */
  const extend = async (bookId: string) => {
    const r = await request('book:extend', { bookId });
    if (!r.ok) {
      fail(r.error);
      if (r.error === BOOK_ERRORS.offline) drop(bookId);
      return false;
    }
    set(bs => bs.map(b => (b.bookId === bookId ? r.value : b)));
    await syncLocal(finish, bookId, endsAt(r.value.expiresAt)).catch(notRecorded);
    return true;
  };

  /** « Retirer… »: offline at once, its name free. */
  const remove = async (bookId: string) => {
    const refused = await withdrawBook(bookId);
    if (refused !== null) {
      fail(refused);
      return false;
    }
    drop(bookId);
    await syncLocal(finish, bookId, offline).catch(notRecorded);
    return true;
  };

  /** A book just published: in the list, in place of its former copy. */
  const put = (online: BookOnline) => set(bs => [online, ...bs.filter(b => b.bookId !== online.bookId)]);

  return { mine, books, extend, remove, put, reload: () => setRound(n => n + 1) };
}
