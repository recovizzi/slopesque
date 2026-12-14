// A book online as « Mes livres en ligne » lists it (instants in milliseconds).
import type { BookOnline } from '@slopesque/shared';
import type { BookRow } from './book-store.js';
import type { BooksConfig } from './books-config.js';

export const bookOnline = (config: BooksConfig, b: BookRow): BookOnline => ({
  bookId: b.id,
  name: b.name,
  title: b.title,
  url: config.url(b.name),
  bytes: b.bytes,
  publishedAt: b.publishedAt.getTime(),
  expiresAt: b.expiresAt.getTime(),
  buildHash: b.buildHash,
});
