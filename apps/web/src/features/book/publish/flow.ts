// A book put online (book-publish « Ticket de publication », « Envoi par HTTP, seuls les fichiers manquants »,
// « Progression, annulation et reprise »; T-184, F-145e): its files already made (export/ `bookFiles`), weighed against
// the server's limit before anything goes; a ticket over the WebSocket (the book's server id if it has one, its name,
// its weight, its number of files); the manifest, which the server answers with the fingerprints it lacks for this
// book; only those files, one per request, their progress in bytes; the commit — files still missing sent and the
// commit asked again; the name taken meanwhile said. A ticket that expired on the way is asked again once (the book's
// files already there stay: only what is missing goes). A retry, or a resume after « Annuler », goes the same way with
// the server id the first ticket gave (`ticketed`): the server keeps an abandoned upload's files for an hour.
import { BOOK_ERRORS, bookWeightError, type Ack, type BookNameReason, type BookOnline } from '@slopesque/shared';
import { request } from '../../../app/net';
import type { BuiltBook } from '../export';
import { bookHttp, type BookHttp, type UploadTicket } from './upload';

/** A refusal said as is (the server's words, or ours). */
export class PublishError extends Error {}
/** The ticket expired on the way: another one is asked. */
class Expired extends Error {}

export interface PublishJob {
  built: BuiltBook;
  /** The book's id on the server: its online copy's, or the one a first ticket gave (null: never asked). */
  bookId: string | null;
  name: string;
  maxBytes: number;
  signal: AbortSignal;
  http?: BookHttp;
  /** The server's id for this book, as soon as a ticket gives it (kept for a retry). */
  ticketed?(bookId: string): void;
  /** The files' bytes sent so far, of `total` (the missing ones). */
  sending?(sent: number, total: number): void;
}

export type Published =
  | { kind: 'online'; online: BookOnline }
  /** The name refused at the ticket (checked again there). */
  | { kind: 'name'; name: string; reason: BookNameReason }
  /** The name taken by another book between the ticket and the commit: its files wait for another name. */
  | { kind: 'taken' };

/** How many times a commit that still misses files is answered by sending them. */
const COMMIT_ROUNDS = 3;

const valueOf = <T>(a: Ack<T>): T => {
  if (a.ok) return a.value;
  if (a.error === BOOK_ERRORS.ticket) throw new Expired(a.error);
  throw new PublishError(a.error);
};

/** What the book weighs as sent: its files, each once, and its manifest. */
export const sentBytes = (built: BuiltBook, json: string) => built.bytes + new TextEncoder().encode(json).length;

export async function publishBook(job: PublishJob): Promise<Published> {
  const { built, signal } = job;
  const http = job.http ?? bookHttp();
  const json = JSON.stringify(built.manifest);
  const bytes = sentBytes(built, json);
  if (bytes > job.maxBytes) throw new PublishError(bookWeightError(bytes, job.maxBytes));
  let bookId = job.bookId;

  const send = async (t: UploadTicket, missing: readonly string[]) => {
    const files = missing.map(sha => {
      const f = built.files.get(sha);
      if (!f) throw new PublishError('Le serveur demande un fichier que ce livre n’a pas : réessaie.');
      return { sha, blob: f.blob };
    });
    const total = files.reduce((n, f) => n + f.blob.size, 0);
    let sent = 0;
    job.sending?.(sent, total);
    for (const f of files) {
      signal.throwIfAborted();
      valueOf(await http.file(t, f.sha, f.blob, signal));
      sent += f.blob.size;
      job.sending?.(sent, total);
    }
  };

  const upload = async (t: UploadTicket): Promise<Published> => {
    await send(t, valueOf(await http.manifest(t, json, signal)).missing);
    for (let round = 0; round < COMMIT_ROUNDS; round++) {
      signal.throwIfAborted();
      const c = valueOf(await http.commit(t, signal));
      if (!('reason' in c)) return { kind: 'online', online: c };
      if (c.reason === 'taken') return { kind: 'taken' };
      await send(t, c.missing);
    }
    throw new PublishError('Le serveur n’a pas reçu tous les fichiers du livre : réessaie.');
  };

  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    const asked = await request('book:get-ticket', { bookId, name: job.name, bytes, fileCount: built.files.size });
    signal.throwIfAborted();
    const t = valueOf(asked);
    if (!t.ok) return { kind: 'name', name: t.name, reason: t.reason };
    bookId = t.bookId;
    job.ticketed?.(t.bookId);
    try {
      return await upload(t);
    } catch (e) {
      if (!(e instanceof Expired) || attempt > 0) throw e instanceof Expired ? new PublishError(e.message) : e;
    }
  }
}
