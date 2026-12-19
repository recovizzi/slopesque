// « Publier », « Republier », « Publier de nouveau » in the open book (book-publish « Publier un livre en ligne »,
// « Progression, annulation et reprise »; F-145, F-145e, F-122): the book's pending changes written, its files made
// with their progress (« Préparation des pages (6/14)… »; kept for a retry while the book does not change), then put
// online (flow.ts: « Envoi (12 / 18 Mo)… »); « Annuler » stops it, nothing changed online nor on the device; a failure
// is said with « Réessayer », which resumes with the server id the first ticket gave (kept for the panel's life: the
// server keeps the files an hour). Online: the book's record of its copy written without counting as an edit (its
// date the later of the server's and the book's last change: never « modifié depuis » by a clock's skew), then the
// book kept as a version (« Publié le 14 déc. »); a failure to write them is said as such (the book is online).
import { BOOK_ERRORS, type BookHosting, type BookOnline } from '@slopesque/shared';
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../../../app/store';
import { bookFiles, type BuiltBook } from '../export';
import { publishedVersionName, useFinish } from '../finish/context';
import { publishBook, PublishError } from './flow';
import { publishRecord } from './hosting';
import { NoAnswer, type BookHttp } from './upload';
import { NO_ANSWER, ONLINE_NOT_RECORDED } from './words';

export type PublishRun =
  | { kind: 'idle' }
  | { kind: 'preparing'; done: number; total: number }
  | { kind: 'sending'; sent: number; total: number }
  | { kind: 'failed'; message: string; retry: boolean };

/** What a publication ended on that the output shows: the name to choose again (refused at the ticket, taken at the
 *  commit). */
export type NameTurn = { name: string; taken: boolean } | null;

/** The server's id of a book whose first upload did not end (by the book's id here): its files wait on the server. */
const drafts = new Map<string, string>();

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';
const messageOf = (e: unknown) =>
  e instanceof NoAnswer ? NO_ANSWER : e instanceof Error && e.message ? e.message : NO_ANSWER;

export interface PublishingOptions {
  hosting: BookHosting;
  /** The book online: « Mes livres en ligne » shows it at once. */
  onOnline(b: BookOnline): void;
  /** The name to choose again (its field checks it anew). */
  onTurn?(): void;
  http?: BookHttp;
}

export function usePublishing(o: PublishingOptions) {
  const finish = useFinish();
  const [run, setRun] = useState<PublishRun>({ kind: 'idle' });
  const [turn, setTurn] = useState<NameTurn>(null);
  const stop = useRef<AbortController | null>(null);
  const kept = useRef<{ key: string; built: BuiltBook } | null>(null);
  const last = useRef('');
  useEffect(() => () => stop.current?.abort(), []);

  /** The book's files, made again only when it changed since. */
  const build = async (signal: AbortSignal) => {
    const book = finish.session.s.getState().book;
    const key = `${book.updatedAt}|${book.presentation.textureQuality}`;
    if (kept.current?.key === key) return kept.current.built;
    const ctx = finish.output({
      signal,
      progress: (done, total) => !signal.aborted && setRun({ kind: 'preparing', done, total }),
    });
    const built = await bookFiles(ctx);
    kept.current = { key, built };
    return built;
  };

  /** The book online: its record and its version kept here; a failure there is said, never as a failed publication
   *  (the book is online: « Réessayer » would ask for a new ticket). */
  const recordOnline = async (online: BookOnline, updatedAt: string) => {
    try {
      await finish.amend({ publish: publishRecord(online, updatedAt) });
      await finish.keepVersion(publishedVersionName(new Date()), 'publish');
    } catch {
      useStore.getState().fail(ONLINE_NOT_RECORDED);
    }
  };

  const publish = async (name: string) => {
    stop.current?.abort();
    const ctl = new AbortController();
    stop.current = ctl;
    const { signal } = ctl;
    const id = finish.session.s.getState().book.id;
    last.current = name;
    setTurn(null);
    setRun({ kind: 'preparing', done: 0, total: 0 });
    try {
      await finish.ready();
      const built = await build(signal);
      const r = await publishBook({
        built,
        bookId: finish.session.s.getState().book.publish?.bookId ?? drafts.get(id) ?? null,
        name,
        maxBytes: o.hosting.maxBytes,
        signal,
        ...(o.http && { http: o.http }),
        ticketed: bookId => drafts.set(id, bookId),
        sending: (sent, total) => !signal.aborted && setRun({ kind: 'sending', sent, total }),
      });
      signal.throwIfAborted();
      if (r.kind === 'name') {
        setTurn({ name: r.name, taken: false });
        o.onTurn?.();
        return setRun({ kind: 'idle' });
      }
      if (r.kind === 'taken') {
        setTurn({ name, taken: true });
        o.onTurn?.();
        return setRun({ kind: 'failed', message: BOOK_ERRORS.taken, retry: false });
      }
      drafts.delete(id);
      o.onOnline(r.online);
      await recordOnline(r.online, built.book.updatedAt);
      setRun({ kind: 'idle' });
    } catch (e) {
      if (isAbort(e) || signal.aborted) return setRun({ kind: 'idle' });
      const retry = !(e instanceof PublishError) || e.message !== BOOK_ERRORS.owner;
      setRun({ kind: 'failed', message: messageOf(e), retry });
    } finally {
      if (stop.current === ctl) stop.current = null;
    }
  };

  const cancel = () => {
    stop.current?.abort(new DOMException('Annulé', 'AbortError'));
    stop.current = null;
    setRun({ kind: 'idle' });
  };

  const busy = run.kind === 'preparing' || run.kind === 'sending';
  return {
    run,
    busy,
    turn,
    publish: (name: string) => void publish(name),
    /** « Réessayer »: the same name again, only what the server still misses sent. */
    retry: () => void publish(last.current),
    cancel,
  };
}
