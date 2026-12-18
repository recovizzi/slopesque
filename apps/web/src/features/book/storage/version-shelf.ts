// The versions of the books of a store (versions.ts holds the files' logic): read anywhere, written only where the
// book is open with its lock, one write after the other, the book's weight counted with its own.
import type { Book } from '@slopesque/book';
import type { BookFiles } from './files';
import type { BookGate, Held } from './lock';
import type { VersionBook, VersionInfo, VersionOrigin } from './store';
import { readVersion, removeVersion, restoreVersion, saveVersion, versionCover, versionsOf } from './versions';

export class VersionShelf {
  constructor(
    private readonly files: BookFiles,
    private readonly gate: Pick<BookGate, 'serial'>,
    private readonly now: () => number,
    /** The book's open state, writable: throws when the book is not open here with its lock. */
    private readonly writable: (id: string) => Held,
    /** The book's weight counted again from its files, its summary updated. */
    private readonly recount: (id: string, h: Held) => Promise<void>,
  ) {}

  list(id: string): Promise<VersionInfo[]> {
    return versionsOf(this.files, id);
  }

  cover(id: string, versionId: string): Promise<Blob | null> {
    return versionCover(this.files, id, versionId);
  }

  read(id: string, versionId: string): Promise<VersionBook> {
    return readVersion(this.files, id, versionId);
  }

  save(id: string, v: { name: string; origin: VersionOrigin }): Promise<VersionInfo> {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const r = await saveVersion(this.files, id, { ...v, at: new Date(this.now()).toISOString() });
      h.bytes += r.bytes;
      return r.version;
    });
  }

  restore(id: string, versionId: string): Promise<Book> {
    return this.gate.serial(id, async () => {
      const h = this.writable(id);
      const book = await restoreVersion(this.files, id, versionId, h.book, new Date(this.now()));
      h.book = book;
      await this.recount(id, h);
      return book;
    });
  }

  remove(id: string, versionId: string): Promise<void> {
    return this.gate.serial(id, async () => {
      this.writable(id);
      await removeVersion(this.files, id, versionId);
    });
  }
}
