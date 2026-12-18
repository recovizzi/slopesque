// Ma Petite Histoire over one store of books (openspec add-book-app): the home, or the book open in the studio (kept in
// the app's memory); the home's windows — a new book, the Paramètres, renaming, a copy at another format, deleting —;
// what they do is useLibraryActions.ts. The welcome animation plays over the home, once in the panel's life.
import type { ProjectMeta } from '@slopesque/book';
import { lazy, Suspense, useRef, useState } from 'react';
import { LoadingState, useNow } from '../../design';
import { useAppSlot } from '../apps/api';
import { askAutoBackup } from './backup';
import { DeleteDialog, RenameDialog } from './home/dialogs';
import { Home } from './home/Home';
import { stateOf } from './home/model';
import { NewBook } from './home/NewBook';
import { ReshapeDialog } from './home/ReshapeDialog';
import { SettingsDialog } from './home/SettingsDialog';
import { useBookList } from './home/useBookList';
import { OPEN_BOOK, useLater } from './memory';
import { Welcome, welcomeDue } from './preview';
import { booksDomain, useBookHosting } from './publish';
import { saveSettings, useBookSettings } from './settings';
import type { BookStore } from './storage';
import { useLibraryActions } from './useLibraryActions';

/** The studio, loaded when a book opens (the drawing and writing editors come with it). */
const Studio = lazy(() => import('./studio/Studio').then(m => ({ default: m.Studio })));

type Dialog = { kind: 'new' | 'settings' } | { kind: 'rename' | 'delete' | 'reshape'; id: string } | null;

const isOnline = (b: ProjectMeta, now: number) => ['published', 'published-dirty'].includes(stateOf(b, now));

export function Library({ scope, store }: { scope: string; store: BookStore }) {
  const list = useBookList(store);
  const settings = useBookSettings(scope);
  const [open, setOpen] = useAppSlot(OPEN_BOOK);
  const [later, putOff] = useLater();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [welcome, setWelcome] = useState(() => welcomeDue(settings.splash));
  const now = useNow(60_000);
  const link = useRef<HTMLAnchorElement>(null);
  const domain = booksDomain(useBookHosting());
  const target = dialog && 'id' in dialog ? list.books.find(b => b.id === dialog.id) : undefined;
  const a = useLibraryActions({
    store,
    list,
    autoBackup: settings.autoBackup,
    domain,
    link,
    open: setOpen,
    ask: (kind, id) => setDialog({ kind, id }),
    done: () => setDialog(null),
  });
  const busy = a.busy;

  return (
    <>
      {open ? (
        <Suspense fallback={<LoadingState className="mph-studio-wait">Ouverture…</LoadingState>}>
          <Studio key={open} store={store} id={open} onBack={() => a.close(open)} />
        </Suspense>
      ) : (
        <Home
          books={list.books}
          loaded={list.loaded}
          failed={list.failed}
          onRetry={list.refresh}
          bytes={list.bytes}
          kind={store.kind}
          autoBackup={settings.autoBackup}
          later={later}
          onLater={putOff}
          onNew={() => setDialog({ kind: 'new' })}
          onImport={a.importMph}
          onSettings={() => setDialog({ kind: 'settings' })}
          onAction={a.act}
          onSample={a.sample}
        />
      )}
      {welcome && <Welcome onDone={() => setWelcome(false)} />}
      <a ref={link} className="mph-download" hidden aria-hidden="true" tabIndex={-1} />
      {dialog?.kind === 'new' && (
        <NewBook author={settings.author.name} busy={busy} onCreate={a.create} onCancel={() => setDialog(null)} />
      )}
      {dialog?.kind === 'settings' && (
        <SettingsDialog
          settings={settings}
          onChange={patch => saveSettings(scope, patch)}
          onAskBackup={() => askAutoBackup()}
          onSaveAll={a.saveEvery}
          books={list.books}
          bytes={list.bytes}
          kind={store.kind}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'rename' && target && (
        <RenameDialog
          title={target.title}
          onRename={title => a.rename(target.id, title)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'reshape' && target && (
        <ReshapeDialog
          title={target.title}
          shape={target.shape}
          busy={busy}
          onReshape={shape => a.reshape(target.id, target.title, shape)}
          onCancel={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'delete' && target && (
        <DeleteDialog
          title={target.title}
          online={isOnline(target, now)}
          domain={domain}
          busy={busy}
          onDelete={() => void a.remove(target.id, target.title, isOnline(target, now) ? target.publish.bookId : null)}
          onCancel={() => setDialog(null)}
        />
      )}
    </>
  );
}
