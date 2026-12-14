// One book written in one place at a time (openspec add-book-app, book-storage « Un livre ouvert à deux endroits »): a
// lock per book for the whole origin of the extension (`navigator.locks`, shared by its panels in every window), held
// while the book is open. The second panel to open it gets no lock: it shows the book read only. Without the API
// (a test, an old browser) every book is writable.
import type { Book } from '@slopesque/book';
import { StorageError } from './store';

/** A book open here: its skeleton, its weight, its lock (null: read only), its assets' files once listed, the assets
 *  put since it opened (a sweep never takes them: their page may not be saved yet). */
export interface Held {
  book: Book;
  bytes: number;
  release: (() => void) | null;
  assets: Map<string, string> | null;
  fresh: Set<string>;
}

export interface BookLocks {
  /** The lock `name` taken: the function that gives it back (done once it is free again); null when another holder
   *  has it. */
  take(name: string): Promise<(() => Promise<void>) | null>;
}

/** What the stores use of `navigator.locks` (a test gives its own). */
export interface LockManagerLike {
  request(name: string, options: { ifAvailable: boolean }, callback: (lock: unknown) => Promise<void>): Promise<void>;
}

export function webLocks(manager: LockManagerLike | null = globalThis.navigator?.locks ?? null): BookLocks {
  const free = () => Promise.resolve();
  if (!manager) return { take: () => Promise.resolve(free) };
  return {
    take: name =>
      new Promise(resolve => {
        let release = () => {};
        const held = new Promise<void>(r => (release = r));
        const done: Promise<void> = manager
          .request(name, { ifAvailable: true }, async lock => {
            if (!lock) return resolve(null);
            resolve(() => {
              release();
              return done;
            });
            await held;
          })
          .catch(() => resolve(free));
      }),
  };
}

/** The locks of one process (the tests: two stores of the same origin). */
export function memoryLocks(): BookLocks {
  const held = new Set<string>();
  return {
    take: name => {
      if (held.has(name)) return Promise.resolve(null);
      held.add(name);
      return Promise.resolve(() => {
        held.delete(name);
        return Promise.resolve();
      });
    },
  };
}

/** The order and the locks of a store's books: each book's writes one after the other (`serial`), and the lock of a
 *  book taken for one action (`locked`: another panel has it, StorageError `locked`). */
export class BookGate {
  private readonly queues = new Map<string, Promise<unknown>>();
  /** The locks given back and not free yet (a book closed then opened again at once). */
  private readonly freeing = new Map<string, Promise<void>>();

  constructor(
    private readonly locks: BookLocks,
    /** The lock names' start: the scope (one server and account). */
    private readonly scope: string,
  ) {}

  /** The book's lock (after it was given back here, when it is being given back); null: another panel has it. */
  async take(id: string): Promise<(() => void) | null> {
    await this.freeing.get(id);
    const release = await this.locks.take(`${this.scope}|${id}`);
    if (!release) return null;
    return () => {
      const freed = release();
      this.freeing.set(id, freed);
      void freed.then(() => {
        if (this.freeing.get(id) === freed) this.freeing.delete(id);
      });
    };
  }

  /** `work` after the other writes of the book (run even when one before failed). */
  serial<T>(id: string, work: () => Promise<T>): Promise<T> {
    const run = (this.queues.get(id) ?? Promise.resolve()).then(work, work);
    this.queues.set(
      id,
      run.catch(() => {}),
    );
    return run;
  }

  /** `work` in the book's order, under its lock taken for it. */
  async locked<T>(id: string, work: () => Promise<T>): Promise<T> {
    const release = await this.take(id);
    if (!release) throw new StorageError('locked');
    try {
      return await this.serial(id, work);
    } finally {
      release();
    }
  }
}
