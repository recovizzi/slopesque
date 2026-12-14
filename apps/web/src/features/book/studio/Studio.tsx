// A book opened in the studio (openspec add-book-app, book-app « Atelier », « Gros livres », « Enregistrement et
// versions »): opening takes the book's lock (another panel has it: read only, « Ce livre est ouvert ailleurs »),
// repairs its pages and sweeps the files nothing uses any more; the studio shows at once on its skeleton and its
// thumbnails, the page open read next. Leaving writes what waits, then gives the lock back. A version restored opens
// the book again. The rich layers' pictures are made on the raster's stage, mounted here.
import { useEffect, useState } from 'react';
import { EmptyState, LoadingState, Note, type FrameLayout } from '../../../design';
import { useStore } from '../../../app/store';
import { createFabric, type EngineKit } from '../../draw/editor';
import { RasterStage } from '../raster';
import { STORAGE_ERRORS, type BookStore } from '../storage';
import { bookAssets, type BookAssets } from './assets';
import { openSession, type Live } from './session/live';
import { StudioProvider } from './session/state';
import { StudioView } from './StudioView';

export const READ_ONLY = `${STORAGE_ERRORS.locked} Tu le vois sans pouvoir le modifier ; ferme-le là-bas pour le reprendre ici.`;

type Opened =
  | { kind: 'loading' }
  | { kind: 'failed' }
  | { kind: 'open'; live: Live; assets: BookAssets; writable: boolean; repaired: string[] };

export interface StudioProps {
  store: BookStore;
  id: string;
  onBack: () => void;
  /** « Voir le livre » (the 3D preview), once it is there. */
  onPreview?: (pageId: string) => void;
  /** « Terminer » (the outputs), once they are there. */
  onFinish?: () => void;
  /** The kit the pages are drawn with (tests: a fake one); default: Fabric's. */
  kit?: () => EngineKit;
  /** A layout given (tests): nothing measured. */
  layout?: FrameLayout;
}

const say = (message: string) => useStore.getState().toast(message, 'ok');

export function Studio({ store, id, onBack, onPreview, onFinish, kit = createFabric, layout }: StudioProps) {
  const [opened, setOpened] = useState<Opened>({ kind: 'loading' });
  const [round, setRound] = useState(0);
  useEffect(() => {
    let live = true;
    let made: { live: Live; assets: BookAssets } | null = null;
    void store
      .open(id)
      .then(o => {
        if (!live) return;
        if (!o.ok) return setOpened({ kind: 'failed' });
        made = {
          live: openSession({ store, book: o.book, writable: o.writable, thumbs: o.thumbs, kit: kit() }),
          assets: bookAssets(store, id),
        };
        setOpened({ kind: 'open', ...made, writable: o.writable, repaired: o.repaired });
        if (o.writable) void store.sweep(id).catch(() => {});
      })
      .catch(() => live && setOpened({ kind: 'failed' }));
    return () => {
      live = false;
      const was = made;
      setOpened({ kind: 'loading' });
      void (was ? was.live.close().finally(() => was.assets.release()) : Promise.resolve()).finally(() =>
        store.close(id),
      );
    };
  }, [store, id, round, kit]);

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
        {...(onPreview && { onPreview })}
        {...(onFinish && { onFinish })}
        {...(layout && { layout })}
      />
      <RasterStage />
    </StudioProvider>
  );
}
