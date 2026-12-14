// Ma Petite Histoire over one store of books (openspec add-book-app): the home, or the book open in the studio (kept in
// the app's memory); the home's windows — a new book, the Paramètres, renaming, a copy at another format, deleting —; the `.mph` imported, the
// project downloaded (its backup dated), every book saved at once, the automatic backup when a changed book is
// closed. The store's failures are said in a Toast. The welcome animation plays over the home, once in the panel's life.
// The development build adds « Voir le livre » on a card and « Livre d'exemple » (a drawn book) to try the preview.
import { copyTitle, reshapeTo, type BookShape, type BookWithPages } from '@slopesque/book';
import { lazy, Suspense, useRef, useState } from 'react';
import { useStore } from '../../app/store';
import { LoadingState, useNow } from '../../design';
import { useAppSlot } from '../apps/api';
import { askAutoBackup, autoBackup, saveAll, saveProject } from './backup';
import type { CardAction } from './home/BookCard';
import { DeleteDialog, RenameDialog } from './home/dialogs';
import { Home, isMph } from './home/Home';
import { stateOf } from './home/model';
import { NewBook } from './home/NewBook';
import { ReshapeDialog } from './home/ReshapeDialog';
import { SettingsDialog } from './home/SettingsDialog';
import { useBookList } from './home/useBookList';
import { OPEN_BOOK, useLater } from './memory';
import { StoredPreview, Welcome, welcomeDue } from './preview';
import { saveSettings, useBookSettings } from './settings';
import { asStorageError, MPH_ERRORS, type BookStore } from './storage';

/** The studio, loaded when a book opens (the drawing and writing editors come with it). */
const Studio = lazy(() => import('./studio/Studio').then(m => ({ default: m.Studio })));

type Dialog = { kind: 'new' | 'settings' } | { kind: 'rename' | 'delete' | 'reshape'; id: string } | null;

const fail = (e: unknown) => useStore.getState().fail(asStorageError(e).message);
const said = (message: string) => useStore.getState().toast(message, 'ok');

export function Library({ scope, store }: { scope: string; store: BookStore }) {
  const list = useBookList(store);
  const settings = useBookSettings(scope);
  const [open, setOpen] = useAppSlot(OPEN_BOOK);
  const [later, putOff] = useLater();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [welcome, setWelcome] = useState(() => welcomeDue(settings.splash));
  const [looking, setLooking] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useNow(60_000);
  const link = useRef<HTMLAnchorElement>(null);
  const target = dialog && 'id' in dialog ? list.books.find(b => b.id === dialog.id) : undefined;

  const run = (work: () => Promise<unknown>) => void work().catch(fail).finally(list.refresh);
  const copyOf = (title: string) =>
    copyTitle(
      title,
      list.books.map(b => b.title),
    );

  /** A copy at another format: its pages made again by the model, marked « à vérifier ». */
  const reshape = (id: string, title: string, shape: BookShape) => {
    setBusy(true);
    void store
      .duplicate(id, { title: copyOf(title), reshape: reshapeTo(shape) })
      .then(m => (setDialog(null), said(`« ${m.title} » est prêt : ses pages sont à vérifier.`)), fail)
      .finally(() => {
        setBusy(false);
        list.refresh();
      });
  };

  const create = (b: BookWithPages) => {
    setBusy(true);
    void store
      .create(b)
      .then(() => {
        setDialog(null);
        setOpen(b.book.id);
      }, fail)
      .finally(() => {
        setBusy(false);
        list.refresh();
      });
  };

  const importMph = (file: File) => {
    if (!isMph(file)) return useStore.getState().fail(MPH_ERRORS['not-zip']);
    run(async () => said(`« ${(await store.importMph(file)).title} » est arrivé.`));
  };

  const act = (id: string, a: CardAction) => {
    const book = list.books.find(b => b.id === id);
    if (!book) return;
    if (a === 'open') setOpen(id);
    else if (a === 'preview') setLooking(id);
    else if (a === 'rename' || a === 'delete' || a === 'reshape') setDialog({ kind: a, id });
    else if (a === 'duplicate') run(() => store.duplicate(id, { title: copyOf(book.title) }));
    else if (a === 'save' && link.current) {
      const anchor = link.current;
      run(() => saveProject(store, id, anchor));
    }
  };

  const sample = async () => {
    const { drawnBook } = await import('@slopesque/book/fixtures');
    await store.create(drawnBook());
    said('Le livre d’exemple est arrivé.');
  };

  const saveEvery = async () => {
    const anchor = link.current;
    if (!anchor) return;
    const ids = list.books.map(b => b.id);
    await saveAll(store, ids, anchor)
      .then(n => said(n < 2 ? 'Le livre est sauvegardé.' : `Les ${n} livres sont sauvegardés.`), fail)
      .finally(list.refresh);
  };

  const close = (id: string) => {
    setOpen(null);
    const book = list.books.find(b => b.id === id);
    const changed = book && (book.backupAt === null || book.updatedAt > book.backupAt);
    if (settings.autoBackup && changed) run(() => autoBackup(store, id));
    else list.refresh();
  };

  return (
    <>
      {open ? (
        <Suspense fallback={<LoadingState className="mph-studio-wait">Ouverture…</LoadingState>}>
          <Studio key={open} store={store} id={open} onBack={() => close(open)} />
        </Suspense>
      ) : (
        <Home
          books={list.books}
          loaded={list.loaded}
          bytes={list.bytes}
          kind={store.kind}
          autoBackup={settings.autoBackup}
          later={later}
          onLater={putOff}
          onNew={() => setDialog({ kind: 'new' })}
          onImport={importMph}
          onSettings={() => setDialog({ kind: 'settings' })}
          onAction={act}
          onSample={__RELEASE__ ? undefined : () => run(sample)}
        />
      )}
      {looking && (
        <StoredPreview
          key={looking}
          store={store}
          id={looking}
          onClose={() => setLooking(null)}
          onFail={() => (setLooking(null), useStore.getState().fail('Ce livre ne s’ouvre pas.'))}
        />
      )}
      {welcome && <Welcome onDone={() => setWelcome(false)} />}
      <a ref={link} className="mph-download" hidden aria-hidden="true" tabIndex={-1} />
      {dialog?.kind === 'new' && (
        <NewBook author={settings.author.name} busy={busy} onCreate={create} onCancel={() => setDialog(null)} />
      )}
      {dialog?.kind === 'settings' && (
        <SettingsDialog
          settings={settings}
          onChange={patch => saveSettings(scope, patch)}
          onAskBackup={() => askAutoBackup()}
          onSaveAll={saveEvery}
          books={list.books}
          bytes={list.bytes}
          kind={store.kind}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'rename' && target && (
        <RenameDialog
          title={target.title}
          onRename={title => (setDialog(null), run(() => store.rename(target.id, title)))}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'reshape' && target && (
        <ReshapeDialog
          title={target.title}
          shape={target.shape}
          busy={busy}
          onReshape={shape => reshape(target.id, target.title, shape)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'delete' && target && (
        <DeleteDialog
          title={target.title}
          online={['published', 'published-dirty'].includes(stateOf(target, now))}
          onDelete={() => (setDialog(null), run(() => store.remove(target.id)))}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}
