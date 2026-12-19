// The published books' rows (T-185, T-195c): a book online is a row whose end is still to come; its name is unique
// among the rows, and a name is taken at the commit — in one transaction that first deletes an expired row still
// holding it (a name is free at the very hour its book ends, not at the next hourly pass), then switches the book to
// its new version (the readers see the old one whole until then, the new one whole after).
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, count, eq, gt, lte, ne, or, sql, sum } from 'drizzle-orm';
import { DB, type Db } from '../db/db.module.js';
import { isUniqueViolation } from '../db/unique-violation.js';
import { accounts, bookFiles, books, roomMembers, type BookFileKind } from '../db/schema.js';

export type BookRow = typeof books.$inferSelect;
export interface BookFileRow {
  kind: BookFileKind;
  sha256: string;
  bytes: number;
}
/** A version to put online: the book, its owner, its name and what its manifest says, its files. */
export interface BookVersion {
  bookId: string;
  ownerId: string;
  name: string;
  title: string;
  author: string;
  lang: string;
  buildHash: string;
  pages: number;
  interiorPages: number;
  files: BookFileRow[];
}
/** A book's address that no longer leads to it: the book's internal id and that name. */
export interface GoneBook {
  id: string;
  name: string;
}
/** A commit: the book online (and the files of its previous version, to delete after the switch; `gone`, the
 *  addresses that lead to another book or none now — an ended book's name taken, this book's former one), or why not. */
export type StoreCommit = { row: BookRow; previous: BookFileRow[]; gone: GoneBook[] } | 'taken' | 'quota' | 'owner';

/** A book's internal id, as the console is given it. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const online = (now: Date) => gt(books.expiresAt, now);

@Injectable()
export class BookStore {
  constructor(@Inject(DB) private readonly db: Db) {}

  /** The book online under this name. */
  async online(name: string): Promise<BookRow | undefined> {
    const [row] = await this.db
      .select()
      .from(books)
      .where(and(eq(books.name, name), online(new Date())));
    return row;
  }

  async byId(id: string): Promise<BookRow | undefined> {
    const [row] = await this.db.select().from(books).where(eq(books.id, id));
    return row;
  }

  /** A book by its name or its internal id (the console), online or not yet purged. */
  async find(nameOrId: string): Promise<(BookRow & { owner: string }) | undefined> {
    const uuid = UUID.test(nameOrId);
    const [row] = await this.db
      .select({ book: books, owner: accounts.name })
      .from(books)
      .innerJoin(accounts, eq(accounts.id, books.ownerId))
      .where(uuid ? or(eq(books.id, nameOrId), eq(books.name, nameOrId)) : eq(books.name, nameOrId));
    return row && { ...row.book, owner: row.owner };
  }

  /** The books online with their author's name, the soonest to end first (the console): of one account, or ending
   *  before a date. */
  list(filter: { owner?: string; endingBefore?: Date } = {}): Promise<{ book: BookRow; owner: string }[]> {
    return this.db
      .select({ book: books, owner: accounts.name })
      .from(books)
      .innerJoin(accounts, eq(accounts.id, books.ownerId))
      .where(
        and(
          online(new Date()),
          filter.owner ? eq(books.ownerId, filter.owner) : undefined,
          filter.endingBefore ? lte(books.expiresAt, filter.endingBefore) : undefined,
        ),
      )
      .orderBy(asc(books.expiresAt));
  }

  /** What the books online weigh together: their number, authors, bytes, and how many end before `soon`. */
  async stats(soon: Date): Promise<{ books: number; authors: number; bytes: number; ending: number }> {
    const [r] = await this.db
      .select({
        n: count(),
        bytes: sum(books.bytes),
        ending: sql<number>`count(*) filter (where ${books.expiresAt} <= ${soon.toISOString()}::timestamptz)::int`,
        authors: sql<number>`count(distinct ${books.ownerId})::int`,
      })
      .from(books)
      .where(online(new Date()));
    return { books: r?.n ?? 0, authors: r?.authors ?? 0, bytes: Number(r?.bytes ?? 0), ending: r?.ending ?? 0 };
  }

  /** My books online, the soonest to end first. */
  mine(ownerId: string): Promise<BookRow[]> {
    return this.db
      .select()
      .from(books)
      .where(and(eq(books.ownerId, ownerId), online(new Date())))
      .orderBy(asc(books.expiresAt));
  }

  /** My books online, this one aside (a republication is not one book more). */
  async countMine(ownerId: string, except: string | null): Promise<number> {
    const [r] = await this.db
      .select({ n: count() })
      .from(books)
      .where(and(eq(books.ownerId, ownerId), online(new Date()), except ? ne(books.id, except) : undefined));
    return r?.n ?? 0;
  }

  /** May this account publish (F-145f): a member of a room at least. */
  async isMember(accountId: string): Promise<boolean> {
    const [r] = await this.db.select({ n: count() }).from(roomMembers).where(eq(roomMembers.accountId, accountId));
    return (r?.n ?? 0) > 0;
  }

  files(bookId: string): Promise<BookFileRow[]> {
    return this.db
      .select({ kind: bookFiles.kind, sha256: bookFiles.sha256, bytes: bookFiles.bytes })
      .from(bookFiles)
      .where(eq(bookFiles.bookId, bookId));
  }

  async hasFile(bookId: string, kind: BookFileKind, sha256: string): Promise<boolean> {
    const [r] = await this.db
      .select({ n: count() })
      .from(bookFiles)
      .where(and(eq(bookFiles.bookId, bookId), eq(bookFiles.kind, kind), eq(bookFiles.sha256, sha256)));
    return (r?.n ?? 0) > 0;
  }

  /** Puts a version online until `expiresAt`, its name taken; the account's quota checked again. */
  async commit(v: BookVersion, expiresAt: Date, bookLimit: number): Promise<StoreCommit> {
    const now = new Date();
    try {
      return await this.db.transaction(async tx => {
        const [mine] = await tx
          .select({ n: count() })
          .from(books)
          .where(and(eq(books.ownerId, v.ownerId), online(now), ne(books.id, v.bookId)));
        if ((mine?.n ?? 0) >= bookLimit) return 'quota';
        const [old] = await tx.select().from(books).where(eq(books.id, v.bookId)).for('update');
        if (old && old.ownerId !== v.ownerId) return 'owner';
        // an ended book still holding the name lets it go now (its files go at the sweep)
        const ended = await tx
          .delete(books)
          .where(and(eq(books.name, v.name), lte(books.expiresAt, now), ne(books.id, v.bookId)))
          .returning({ id: books.id, name: books.name });
        const previous = old ? await tx.select().from(bookFiles).where(eq(bookFiles.bookId, v.bookId)) : [];
        const values = {
          name: v.name,
          title: v.title,
          author: v.author,
          lang: v.lang,
          buildHash: v.buildHash,
          bytes: v.files.reduce((n, f) => n + f.bytes, 0),
          files: v.files.length,
          pages: v.pages,
          interiorPages: v.interiorPages,
          publishedAt: now,
          expiresAt,
        };
        const [row] = old
          ? await tx.update(books).set(values).where(eq(books.id, v.bookId)).returning()
          : await tx
              .insert(books)
              .values({ id: v.bookId, ownerId: v.ownerId, ...values })
              .returning();
        await tx.delete(bookFiles).where(eq(bookFiles.bookId, v.bookId));
        await tx.insert(bookFiles).values(v.files.map(f => ({ bookId: v.bookId, ...f })));
        const gone = [...ended, ...(old && old.name !== v.name ? [{ id: old.id, name: old.name }] : [])];
        return { row: row!, previous: previous.map(({ kind, sha256, bytes }) => ({ kind, sha256, bytes })), gone };
      });
    } catch (e) {
      if (isUniqueViolation(e)) return 'taken';
      throw e;
    }
  }

  /** « Prolonger » : my book online, its end moved (null: not mine, or no longer online). */
  async extend(ownerId: string, bookId: string, expiresAt: Date): Promise<BookRow | undefined> {
    const [row] = await this.db
      .update(books)
      .set({ expiresAt })
      .where(and(eq(books.id, bookId), eq(books.ownerId, ownerId), online(new Date())))
      .returning();
    return row;
  }

  /** Deletes a book's row (and its files' rows): the row deleted, if any. `ownerId`: only if it is his. */
  async remove(bookId: string, ownerId?: string): Promise<BookRow | undefined> {
    const [row] = await this.db
      .delete(books)
      .where(and(eq(books.id, bookId), ownerId ? eq(books.ownerId, ownerId) : undefined))
      .returning();
    return row;
  }

  /** The books ended: their rows deleted. */
  expired(): Promise<BookRow[]> {
    return this.db.delete(books).where(lte(books.expiresAt, new Date())).returning();
  }

  /** Every file a book online (or ended, not yet purged) references: what the sweep keeps. */
  referenced(): Promise<(BookFileRow & { bookId: string })[]> {
    return this.db
      .select({ bookId: bookFiles.bookId, kind: bookFiles.kind, sha256: bookFiles.sha256, bytes: bookFiles.bytes })
      .from(bookFiles);
  }
}
