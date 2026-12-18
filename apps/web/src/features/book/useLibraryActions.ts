// What the home of Ma Petite Histoire does (openspec add-book-app, « Accueil »): a book made, copied at another format,
// imported from a `.mph`, duplicated, downloaded (its backup dated), every book saved at once, deleted (a book online
// withdrawn from the books' domain first: kept when it cannot be), closed (backed up on its own when it changed and the
// automatic backup is on); in the development build, the drawn sample book added. The store's failures are said in a
// Toast; the list is read again after each action.
import { copyTitle, reshapeTo, type BookShape, type BookWithPages } from '@slopesque/book';
import { useState, type RefObject } from 'react';
import { useStore } from '../../app/store';
import { autoBackup, saveAll, saveProject } from './backup';
import type { CardAction } from './home/BookCard';
import { isMph } from './home/Home';
import type { ListedBook } from './home/useBookList';
import { withdrawBook } from './publish';
import { asStorageError, MPH_ERRORS, type BookStore } from './storage';

const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);
const said = (message: string) => useStore.getState().toast(message, 'ok');

/** Why a book online was not deleted: its copy could not be withdrawn. */
export const notWithdrawn = (title: string, domain: string | null, why: string) =>
  `« ${title} » n’est pas supprimé : il n’a pas pu être retiré de ${domain ?? 'son domaine des livres'}. ${why}`;

/** The drawn sample book: the development build's alone (`__RELEASE__` folds it and its chunk away). */
const sampleBook = __RELEASE__ ? null : () => import('@slopesque/book/fixtures').then(m => m.drawnBook());

export interface LibraryContext {
  store: BookStore;
  list: { books: readonly ListedBook[]; refresh: () => void };
  autoBackup: boolean;
  /** The books' domain, said when a book online cannot be withdrawn. */
  domain: string | null;
  /** The hidden link the browser saves the files through. */
  link: RefObject<HTMLAnchorElement | null>;
  /** A book opened in the studio (null: the home). */
  open: (id: string | null) => void;
  /** A card's window asked for (rename, delete, reshape). */
  ask: (kind: 'rename' | 'delete' | 'reshape', id: string) => void;
  /** The window shown closed. */
  done: () => void;
}

export function useLibraryActions(c: LibraryContext) {
  const { store, list } = c;
  const [busy, setBusy] = useState(false);
  const run = (work: () => Promise<unknown>) => void work().catch(fail).finally(list.refresh);
  const busyWhile = (work: Promise<unknown>) =>
    void work.finally(() => {
      setBusy(false);
      list.refresh();
    });
  const copyOf = (title: string) =>
    copyTitle(
      title,
      list.books.map(b => b.title),
    );

  return {
    busy,

    /** A new book, opened at once. */
    create: (b: BookWithPages) => {
      setBusy(true);
      busyWhile(store.create(b).then(() => (c.done(), c.open(b.book.id)), fail));
    },

    /** A copy at another format: its pages made again by the model, marked « à vérifier ». */
    reshape: (id: string, title: string, shape: BookShape) => {
      setBusy(true);
      busyWhile(
        store
          .duplicate(id, { title: copyOf(title), reshape: reshapeTo(shape) })
          .then(m => (c.done(), said(`« ${m.title} » est prêt : ses pages sont à vérifier.`)), fail),
      );
    },

    importMph: (file: File) => {
      if (!isMph(file)) return useStore.getState().fail(MPH_ERRORS['not-zip']);
      run(async () => said(`« ${(await store.importMph(file)).title} » est arrivé.`));
    },

    rename: (id: string, title: string) => {
      c.done();
      run(() => store.rename(id, title));
    },

    act: (id: string, a: CardAction) => {
      const book = list.books.find(b => b.id === id);
      if (!book) return;
      if (a === 'open') c.open(id);
      else if (a === 'rename' || a === 'delete' || a === 'reshape') c.ask(a, id);
      else if (a === 'duplicate') run(() => store.duplicate(id, { title: copyOf(book.title) }));
      else if (a === 'save' && c.link.current) {
        const anchor = c.link.current;
        run(() => saveProject(store, id, anchor));
      }
    },

    sample: sampleBook
      ? () =>
          run(async () => {
            await store.create(await sampleBook());
            said('Le livre d’exemple est arrivé.');
          })
      : undefined,

    /** Every book downloaded (Paramètres). */
    saveEvery: async () => {
      const anchor = c.link.current;
      if (!anchor) return;
      const ids = list.books.map(b => b.id);
      await saveAll(store, ids, anchor)
        .then(n => said(n < 2 ? 'Le livre est sauvegardé.' : `Les ${n} livres sont sauvegardés.`), fail)
        .finally(list.refresh);
    },

    /** Deleted for good; online, its copy withdrawn first — and when it cannot be, the book kept, the reason said. */
    remove: async (id: string, title: string, bookId: string | null) => {
      if (bookId !== null) {
        setBusy(true);
        const refused = await withdrawBook(bookId).finally(() => setBusy(false));
        if (refused !== null) {
          c.done();
          return useStore.getState().fail(notWithdrawn(title, c.domain, refused));
        }
      }
      c.done();
      run(() => store.remove(id));
    },

    /** The studio closed: the book backed up on its own when it changed since its last backup (and that is on). */
    close: (id: string) => {
      c.open(null);
      const book = list.books.find(b => b.id === id);
      const changed = book && (book.backupAt === null || book.updatedAt > book.backupAt);
      if (c.autoBackup && changed) run(() => autoBackup(store, id));
      else list.refresh();
    },
  };
}
