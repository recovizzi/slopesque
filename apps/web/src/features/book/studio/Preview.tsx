// « Voir le livre » in the studio (openspec add-book-app, book-app « Aperçu »; spec F-101…F-103b, F-123, F-176): the
// book in 3D over the whole pane, opened on the page asked — the bar's button, Ctrl+Entrée, Tab on the page —, its
// pictures from the studio's render pipeline (the pages being edited given to it as they change: session/renders.ts),
// the newest thumbnails shown while a page's picture is made, the book's sounds playing while it is open. Closing it
// comes back to the studio on the page shown; « Éditer cette page » on the page aimed at. Kept mounted once seen: the
// engine waits, paused, for the next opening. « Ouvrir en lecture » of a version shows that version the same way, read
// only (nothing to edit), its pictures by a pipeline of its own over the version's pages.
import type { Book } from '@slopesque/book';
import { useEffect, useEffectEvent, useState } from 'react';
import { LoadingState } from '../../../design';
import { useStore } from '../../../app/store';
import { BookPreview } from '../preview';
import { BookRenders, type RenderStore } from '../render';
import type { BookStore } from '../storage';
import type { Live } from '../session/live';
import { goTo } from '../session/pages';
import { useStudio } from '../session/state';

/** What the preview shows: the book on a page, or a version read. */
export type Shown = { kind: 'book'; page: string } | { kind: 'version'; id: string } | null;

/** A sound's bytes, read from the book's assets. */
const soundOf = (store: BookStore, id: string) => async (assetId: string) => {
  const blob = await store.asset(id, assetId);
  if (!blob) throw new Error(`The sound ${assetId} is missing`);
  return blob.arrayBuffer();
};

export interface StudioPreviewProps {
  live: Live;
  store: BookStore;
  renders: BookRenders;
  shown: Shown;
  /** Closed (the page to come back to, null: the one open). */
  onClose(page: string | null): void;
}

export function StudioPreview({ live, store, renders, shown, onClose }: StudioPreviewProps) {
  const book = useStudio(s => s.book);
  const [page, setPage] = useState<string | null>(null);
  if (shown?.kind === 'book' && shown.page !== page) setPage(shown.page);
  const back = (to: string | null) => {
    if (to) goTo(live, to);
    onClose(to);
  };
  return (
    <>
      <BookPreview
        renders={renders}
        book={book}
        open={shown?.kind === 'book'}
        page={page}
        thumbs={live.thumbs.pictures}
        sound={soundOf(store, book.id)}
        onEdit={back}
        onClose={back}
      />
      {shown?.kind === 'version' && (
        <VersionPreview key={shown.id} store={store} id={book.id} version={shown.id} onClose={() => onClose(null)} />
      )}
    </>
  );
}

const fail = () => useStore.getState().fail('Cette version ne s’ouvre pas.');

/** A version read: its skeleton and pages from the version's files, its pictures by a pipeline of its own (the render
 *  cache is the book's: a page unchanged since is not rendered again). */
function VersionPreview(p: { store: BookStore; id: string; version: string; onClose(): void }) {
  const { store, id, version } = p;
  const [shown, setShown] = useState<{ book: Book; renders: BookRenders } | null>(null);
  const failed = useEffectEvent(() => {
    fail();
    p.onClose();
  });
  useEffect(() => {
    let live = true;
    let made: BookRenders | null = null;
    void store.readVersion(id, version).then(
      v => {
        if (!live) return;
        const pages: RenderStore = {
          readPage: (_, pageId) => v.readPage(pageId),
          asset: (book, blobId) => store.asset(book, blobId),
          renders: store.renders,
        };
        made = new BookRenders(pages, id, v.book);
        setShown({ book: v.book, renders: made });
      },
      () => live && failed(),
    );
    return () => {
      live = false;
      made?.dispose();
    };
  }, [store, id, version]);
  if (!shown)
    return (
      <div className="mph-preview">
        <LoadingState>Ouverture…</LoadingState>
      </div>
    );
  return (
    <BookPreview
      renders={shown.renders}
      book={shown.book}
      open
      page={null}
      sound={soundOf(store, id)}
      onClose={() => p.onClose()}
    />
  );
}
