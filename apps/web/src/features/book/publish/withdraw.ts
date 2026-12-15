// A book taken offline at once (book-publish « Retirer un livre »; F-149b, F-017, TS-PUB-27): « Retirer… », and a
// project deleted from the home while its copy is online — its copy withdrawn first, the project deleted only then.
import { BOOK_ERRORS } from '@slopesque/shared';
import { request } from '../../../app/net';

/** Null when the book is offline now (or was already); else why it is not (the server's words, or no connection). */
export async function withdrawBook(bookId: string): Promise<string | null> {
  const r = await request('book:unpublish', { bookId });
  return r.ok || r.error === BOOK_ERRORS.offline ? null : r.error;
}
