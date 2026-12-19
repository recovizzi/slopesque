// A book online as « Mes livres en ligne » lists it, and as its card in the chat shows it (instants in milliseconds);
// the addresses of its pictures on the books host.
import type { BookCardView, BookOnline } from '@slopesque/shared';
import type { StoredBookCard } from '../db/schema.js';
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

/** A picture of a version of a book, addressed with its build hash's start (`?v=`, not read): a preview or a card kept
 *  by address follows a book published again. */
export const versioned = (image: string, buildHash: string) => `${image}?v=${buildHash.slice(0, 16)}`;

/** The book's card as its message keeps it: the book online now. */
export const bookCard = (config: BooksConfig, b: BookRow): StoredBookCard => ({
  id: b.id,
  name: b.name,
  url: config.url(b.name),
  title: b.title,
  author: b.author,
  pageCount: b.interiorPages,
  cover: versioned(`${config.url(b.name)}cover.webp`, b.buildHash),
  until: b.expiresAt.getTime(),
  offline: false,
});

/** What a reader gets of a kept card: never the book's internal id nor the name it is found by. */
export const cardView = ({ id: _id, name: _name, ...view }: StoredBookCard): BookCardView => view;
