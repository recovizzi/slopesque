// A book opened in the studio (openspec add-book-app, book-app « Atelier », « Gros livres », « Enregistrement et
// versions »): opening takes the book's lock (another panel has it: read only, « Ce livre est ouvert ailleurs »),
// repairs its pages and sweeps the files nothing uses any more; the studio shows at once on its skeleton and its
// thumbnails, the page open read next. Leaving writes what waits, then gives the lock back. A version restored opens
// the book again. The rich layers' pictures are made on the raster's stage, mounted here; the pages' pictures for
// « Voir le livre » and every output of « Terminer » (../finish, loaded when first opened) by the book's render
// pipeline, told of every page changed (Preview.tsx). A print alert chosen in « Terminer » opens its page, its element
// chosen.
import { lazy, Suspense, useEffect, useState } from 'react';
import { EmptyState, LoadingState, Note, type FrameLayout } from '../../../design';
import { useStore } from '../../../app/store';
import { createFabric, type EngineKit } from '../../draw/editor';
import { RasterStage } from '../raster';
import { BookRenders } from '../render';
import { STORAGE_ERRORS, type BookStore } from '../storage';
import { bookAssets, type BookAssets } from '../session/assets';
import { StudioPreview, type Shown } from './Preview';
import { openSession, type Live } from '../session/live';
import { feedRenders } from '../session/renders';
import { StudioProvider } from '../session/state';
import { StudioView } from './StudioView';
import { chooseOnPage, goTo } from '../session/pages';

const Finish = lazy(() => import('../finish/Finish').then(m => ({ default: m.Finish })));

export const READ_ONLY = `${STORAGE_ERRORS.locked} Tu le vois sans pouvoir le modifier ; ferme-le là-bas pour le reprendre ici.`;

type Opened =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'open'; live: Live; assets: BookAssets; renders: BookRenders; writable: boolean; repaired: string[] };

export interface StudioProps {
  store: BookStore;
  id: string;
  onBack: () => void;
  /** The kit the pages are drawn with (tests: a fake one); default: Fabric's. */
  kit?: () => EngineKit;
  /** A layout given (tests): nothing measured. */
  layout?: FrameLayout;
  /** How long a change waits before it is written (tests: none); default the saver's. */
  saveDelay?: number;
}

const say = (message: string) => useStore.getState().toast(message, 'ok');

export function Studio({ store, id, onBack, kit = createFabric, layout, saveDelay }: StudioProps) {
  const [opened, setOpened] = useState<Opened>({ kind: 'loading' });
  const [round, setRound] = useState(0);
  const [shown, setShown] = useState<Shown>(null);
  const [finishing, setFinishing] = useState(false);
  useEffect(() => {
    let live = true;
    let made: { live: Live; assets: BookAssets; renders: BookRenders; unfeed: () => void } | null = null;
    void store
      .open(id)
      .then(o => {
        if (!live) return;
        if (!o.ok) return setOpened({ kind: 'failed' });
        const session = openSession({
          store,
          book: o.book,
          writable: o.writable,
          thumbs: o.thumbs,
          kit: kit(),
          ...(saveDelay !== undefined && { delay: saveDelay }),
        });
        const renders = new BookRenders(store, id, o.book);
        made = { live: session, assets: bookAssets(store, id), renders, unfeed: feedRenders(session.s, renders) };
        setOpened({ kind: 'open', ...made, writable: o.writable, repaired: o.repaired });
        if (o.writable) void store.sweep(id).catch(() => {});
      })
      .catch(() => live && setOpened({ kind: 'failed' }));
    return () => {
      live = false;
      const was = made;
      setOpened({ kind: 'loading' });
      setShown(null);
      setFinishing(false);
      was?.unfeed();
      was?.renders.dispose();
      void (was ? was.live.close().finally(() => was.assets.release()) : Promise.resolve()).finally(() =>
        store.close(id),
      );
    };
  }, [store, id, round, kit, saveDelay]);

  if (opened.kind === 'loading') return <LoadingState className="mph-studio-wait">Ouverture…</LoadingState>;
  if (opened.kind === 'failed')
    return (
      <EmptyState icon="book" className="mph-studio-wait">
        Ce livre ne s’ouvre pas.
      </EmptyState>
    );
  const notes = (
    <>
      {!opened.writable && (
        <Note tone="pending" className="mph-studio-note">
          {READ_ONLY}
        </Note>
      )}
      {opened.repaired.map(r => (
        <Note key={r} tone="alert" className="mph-studio-note">
          {r}
        </Note>
      ))}
    </>
  );
  return (
    <StudioProvider value={opened.live.s}>
      <StudioView
        live={opened.live}
        store={store}
        assets={opened.assets}
        notes={notes}
        onBack={onBack}
        onRestored={() => setRound(r => r + 1)}
        say={say}
        onPreview={page => setShown({ kind: 'book', page })}
        onRead={version => setShown({ kind: 'version', id: version })}
        onFinish={() => setFinishing(true)}
        {...(layout && { layout })}
      />
      {finishing && (
        <Suspense fallback={null}>
          <Finish
            session={opened.live}
            thumbs={opened.live.thumbs.pictures}
            store={store}
            assets={opened.assets}
            renders={opened.renders}
            writable={opened.writable}
            onClose={() => setFinishing(false)}
            onPage={(page, layer) => {
              setFinishing(false);
              goTo(opened.live, page);
              if (layer) chooseOnPage(opened.live, page, [layer]);
            }}
          />
        </Suspense>
      )}
      <StudioPreview
        live={opened.live}
        store={store}
        renders={opened.renders}
        shown={shown}
        onClose={() => {
          if (shown?.kind === 'version') opened.live.s.getState().set({ versions: 'all' });
          setShown(null);
        }}
      />
      <RasterStage />
    </StudioProvider>
  );
}
