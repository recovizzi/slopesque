// The studio of a book — for now its frame only: the book's title, « Retour » to the home, and what the studio will
// fill. Opening it takes the book's lock (another panel has it: read only, « Ce livre est ouvert ailleurs »), repairs
// its pages and sweeps the files nothing uses any more; leaving it gives the lock back.
import type { Book } from '@slopesque/book';
import { useEffect, useState } from 'react';
import { AppFrame, EmptyState, LoadingState, Note } from '../../../design';
import { STORAGE_ERRORS, type BookStore } from '../storage';

export const READ_ONLY = `${STORAGE_ERRORS.locked} Tu le vois sans pouvoir le modifier ; ferme-le là-bas pour le reprendre ici.`;

type Opened =
  { kind: 'loading' } | { kind: 'failed' } | { kind: 'open'; book: Book; writable: boolean; repaired: string[] };

export interface StudioProps {
  store: BookStore;
  id: string;
  onBack: () => void;
}

export function Studio({ store, id, onBack }: StudioProps) {
  const [opened, setOpened] = useState<Opened>({ kind: 'loading' });
  useEffect(() => {
    let live = true;
    void store
      .open(id)
      .then(o => {
        if (!live) return;
        if (!o.ok) return setOpened({ kind: 'failed' });
        setOpened({ kind: 'open', book: o.book, writable: o.writable, repaired: o.repaired });
        if (o.writable) void store.sweep(id).catch(() => {});
      })
      .catch(() => live && setOpened({ kind: 'failed' }));
    return () => {
      live = false;
      store.close(id);
    };
  }, [store, id]);
  const book = opened.kind === 'open' ? opened : null;
  return (
    <AppFrame
      label="Ma Petite Histoire"
      title={book?.book.title ?? 'Ma Petite Histoire'}
      status={book && !book.writable ? 'Lecture seule' : undefined}
      back={{ label: 'Retour', onClick: onBack }}
      className="mph-studio"
    >
      {opened.kind === 'loading' ? (
        <LoadingState>Ouverture…</LoadingState>
      ) : opened.kind === 'failed' ? (
        <EmptyState icon="book">Ce livre ne s’ouvre pas.</EmptyState>
      ) : (
        <div className="mph-studio-body">
          {!opened.writable && <Note tone="pending">{READ_ONLY}</Note>}
          {opened.repaired.map(r => (
            <Note key={r} tone="alert">
              {r}
            </Note>
          ))}
          <EmptyState icon="spreads" className="mph-studio-soon">
            L’atelier arrive bientôt : {opened.book.pages.length} pages t’attendent.
          </EmptyState>
        </div>
      )}
    </AppFrame>
  );
}
