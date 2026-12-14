// « Voir le livre » of a stored book from the home's card (the development build only, until the studio's bar opens
// it): the book opened as the studio opens it (its lock taken, given back on closing), its pictures made by the render
// pipeline, shown by the preview over the home.
import type { Book } from '@slopesque/book';
import { useEffect, useEffectEvent, useState } from 'react';
import { LoadingState } from '../../../design';
import { BookRenders } from '../render';
import type { BookStore } from '../storage';
import { BookPreview } from './BookPreview';

export interface StoredPreviewProps {
  store: BookStore;
  id: string;
  onClose(): void;
  /** The store failed to open the book. */
  onFail(): void;
}

export function StoredPreview({ store, id, onClose, onFail }: StoredPreviewProps) {
  const [shown, setShown] = useState<{ book: Book; renders: BookRenders } | null>(null);
  const failed = useEffectEvent(onFail);
  useEffect(() => {
    let live = true;
    let made: BookRenders | null = null;
    void store
      .open(id)
      .then(o => {
        if (!live) return;
        if (!o.ok) return failed();
        made = new BookRenders(store, id, o.book);
        setShown({ book: o.book, renders: made });
      })
      .catch(() => live && failed());
    return () => {
      live = false;
      made?.dispose();
      store.close(id);
    };
  }, [store, id]);
  if (!shown)
    return (
      <div className="mph-preview">
        <LoadingState>Ouverture…</LoadingState>
      </div>
    );
  return <BookPreview renders={shown.renders} book={shown.book} open page={null} onEdit={onClose} onClose={onClose} />;
}
