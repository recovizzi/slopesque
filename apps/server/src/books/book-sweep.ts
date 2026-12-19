// The books' step of the retention's pass (data-retention, T-186): the books ended deleted — rows, Slopesque's previews
// of their addresses (BookPreviews), files — and the books' bucket swept of the files no book references any more,
// once older than BOOKS_UPLOAD_KEEP_MS (an upload abandoned, a version replaced, a book taken by another's name, an
// account deleted); an upload under way keeps its files. Idempotent: what a failure leaves, the next pass takes.
import { Injectable, Logger } from '@nestjs/common';
import { BookFiles, bookKey, leftToSweep } from './book-files.js';
import { BookPreviews } from './book-previews.js';
import { BookStore } from './book-store.js';
import { BooksConfig } from './books-config.js';

/** What a pass deleted: books ended, their megabytes, files no book references. */
export interface BooksPurged {
  books: number;
  bytes: number;
  orphans: number;
}

const megabytes = (bytes: number) => (bytes / 1024 / 1024).toFixed(1);

@Injectable()
export class BookSweep {
  private readonly log = new Logger('Livres');

  constructor(
    private readonly store: BookStore,
    private readonly files: BookFiles,
    private readonly config: BooksConfig,
    private readonly previews: BookPreviews,
  ) {}

  async run(): Promise<BooksPurged> {
    const out: BooksPurged = { books: 0, bytes: 0, orphans: 0 };
    try {
      const ended = await this.store.expired();
      out.books = ended.length;
      await this.previews.forget(ended.map(b => b.name));
      for (const b of ended)
        out.bytes += await this.files.removeBook(this.log, b.id).catch(leftToSweep(this.log, `« ${b.name} »`));
      if (ended.length)
        this.log.log(`${ended.length} livre(s) expiré(s) supprimé(s), ${megabytes(out.bytes)} Mo libérés`);
      const kept = new Set((await this.store.referenced()).map(f => bookKey(f.bookId, f.kind, f.sha256)));
      const before = Date.now() - this.config.keepMs;
      const orphans = [...(await this.files.list())]
        .filter(([key, o]) => !kept.has(key) && o.at < before)
        .map(([key, o]) => ({ key, bytes: o.bytes }));
      if (orphans.length) {
        const freed = await this.files.remove(this.log, orphans);
        out.orphans = orphans.length;
        out.bytes += freed;
        this.log.log(`${orphans.length} fichier(s) de livres sans livre supprimé(s), ${megabytes(freed)} Mo libérés`);
      }
    } catch (e) {
      this.log.warn(`ménage des livres impossible : ${(e as Error).message}`);
    }
    return out;
  }
}
