// Ma Petite Histoire's published books (add-book-app, T-185), re-exported by schema.ts: a row per book online — its
// internal id (drawn by the server at the first ticket, the prefix of its files in the books bucket, never shown) and
// its name (the public address, unique among the rows: a row lives only while its book is online, or until another
// book takes its expired name) — and the files its manifest uses. An account deleted takes its books (their files go
// at the next sweep).
import { bigint, index, integer, pgTable, primaryKey, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { accounts } from './core.js';
import { at } from './at.js';

const instant = (name: string) => timestamp(name, { withTimezone: true }).notNull();

export const books = pgTable(
  'books',
  {
    id: uuid('id').primaryKey(),
    name: text('name').notNull(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => accounts.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    /** Its author as the book names him (the manifest's), not the account's name. */
    author: text('author').notNull(),
    lang: text('lang').notNull(),
    /** The served version's build hash: the keys of its manifest and its preview picture. */
    buildHash: text('build_hash').notNull(),
    /** Every file of the served version, the manifest and the preview picture included. */
    bytes: bigint('bytes', { mode: 'number' }).notNull(),
    files: integer('files').notNull(),
    /** Its page pictures (the manifest's `textures.pages`: covers included). */
    pages: integer('pages').notNull(),
    /** Its interior pages, as the studio counts them (`interiorPageCount`). */
    interiorPages: integer('interior_pages').notNull(),
    createdAt: at('created_at'),
    publishedAt: instant('published_at'),
    expiresAt: instant('expires_at'),
  },
  t => [
    uniqueIndex('books_name_key').on(t.name),
    index('books_expires').on(t.expiresAt),
    index('books_owner').on(t.ownerId),
  ],
);

/** What a book's file is: a texture, a sound, its manifest, its preview picture, its cover's thumbnail (the chat's
 *  card). */
export type BookFileKind = 'texture' | 'audio' | 'manifest' | 'og' | 'cover';

/** A file of a book's served version: a texture or a sound by its SHA-256, the manifest, the preview picture and the
 *  cover's thumbnail by the build hash. */
export const bookFiles = pgTable(
  'book_files',
  {
    bookId: uuid('book_id')
      .notNull()
      .references(() => books.id, { onDelete: 'cascade' }),
    kind: text('kind').$type<BookFileKind>().notNull(),
    sha256: text('sha256').notNull(),
    bytes: integer('bytes').notNull(),
  },
  t => [primaryKey({ columns: [t.bookId, t.kind, t.sha256] })],
);
