// The upload's HTTP routes (book-publish « Envoi par HTTP, seuls les fichiers manquants »; T-184), on the API's
// origin the ticket names (`url`), each request with its ticket in `X-Ticket`: the manifest (JSON) answered with the
// fingerprints the server lacks, one file per request, then the commit. Each answers as an intent does (`{ ok, value }`
// or `{ ok: false, error }`, the server's French). No answer, or one that is not JSON (a proxy's page): NoAnswer.
// Stopped by the signal: its reason thrown (an AbortError).
import type { Ack, BookCommitResult } from '@slopesque/shared';

/** The server unreachable, or its answer unreadable. */
export class NoAnswer extends Error {}

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;

/** Where an upload goes and with what: the ticket `book:get-ticket` gave. */
export interface UploadTicket {
  ticket: string;
  url: string;
}

export type Committed = Extract<BookCommitResult, { ok: true }>['value'];

export interface BookHttp {
  manifest(t: UploadTicket, json: string, signal: AbortSignal): Promise<Ack<{ missing: string[] }>>;
  file(t: UploadTicket, sha256: string, blob: Blob, signal: AbortSignal): Promise<Ack<null>>;
  commit(t: UploadTicket, signal: AbortSignal): Promise<Ack<Committed>>;
}

async function call<T>(f: FetchLike, url: string, init: RequestInit, signal: AbortSignal): Promise<Ack<T>> {
  let r: Response;
  try {
    r = await f(url, { ...init, signal });
  } catch (e) {
    signal.throwIfAborted();
    throw new NoAnswer(e instanceof Error ? e.message : 'fetch');
  }
  try {
    const answer: Ack<T> = await r.json();
    return answer;
  } catch {
    signal.throwIfAborted();
    throw new NoAnswer(`HTTP ${r.status}`);
  }
}

/** The routes over `fetch` (the browser's by default, read at each call). */
export function bookHttp(f: FetchLike = (url, init) => fetch(url, init)): BookHttp {
  const headers = (t: UploadTicket, type?: string) => ({ 'x-ticket': t.ticket, ...(type && { 'content-type': type }) });
  return {
    manifest: (t, json, signal) =>
      call(f, `${t.url}/manifest`, { method: 'PUT', headers: headers(t, 'application/json'), body: json }, signal),
    file: (t, sha, blob, signal) =>
      call(
        f,
        `${t.url}/files/${sha}`,
        { method: 'PUT', headers: headers(t, 'application/octet-stream'), body: blob },
        signal,
      ),
    commit: (t, signal) => call(f, `${t.url}/commit`, { method: 'POST', headers: headers(t) }, signal),
  };
}
