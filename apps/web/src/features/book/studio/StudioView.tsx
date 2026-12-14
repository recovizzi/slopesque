// The studio of a book (openspec add-book-app, book-app « Atelier », « Barre du livre », « Gros livres »; spec F-059,
// F-059g, F-059h, F-058, F-046): the book's bar over the panel's whole width — the title and its saving state,
// « ‹ 3 / 14 › », « Versions ▾ », « Voir le livre », « Propriétés », « Plein écran », « Terminer » (the rare ones in
// « ⋯ » when narrow) — and under it, by the room there is (AppFrame's layouts): wide (≥ 900 px), the pages in a column
// on the left, the page's editor, the properties in a column on the right; normal and narrow, the editor over a strip
// of pages, the properties in a drawer; low (< 460 px high), the strip folded into « ‹ 3 / 14 › » and a note, once, to
// make the panel bigger. « ⊞ » shows every page over the editor. PageUp / PageDown change the page, Ctrl+S keeps a
// version, Ctrl+Entrée shows the book.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppFrame, Button, Note, cls, type AppFrameAction, type FrameLayout } from '../../../design';
import { useSeen } from '../memory';
import type { BookStore } from '../storage';
import type { BookAssets } from './assets';
import { BookTitle, PageNav, SaveStatus } from './bar';
import { EditorPane, PREVIEW_SOON } from './EditorPane';
import { PageList } from './pages/PageList';
import { PropsPane } from './props/PropsPane';
import type { Live } from './session/live';
import { step } from './session/pages';
import { useStudio } from './session/state';
import type { VersionsApi } from './versions/api';
import { VersionsMenu } from './versions/VersionsMenu';

export const FINISH_SOON = 'Arrive avec les sorties.';
export const LOW_NOTE =
  'Le panneau est bas : agrandis-le (son bord) ou passe en plein écran pour voir la page en grand.';
export const BIG_BOOK =
  'Ce livre a beaucoup de pages : l’export et le premier chargement du livre publié seront plus longs.';
/** Past this many pages, the big book's banner. */
export const BIG_BOOK_PAGES = 48;

export interface StudioViewProps {
  live: Live;
  store: BookStore;
  assets: BookAssets;
  /** The notes the opening says (read only, pages repaired). */
  notes: ReactNode;
  onBack(): void;
  /** A version restored: the book opened again. */
  onRestored(): void;
  onPreview?: (pageId: string) => void;
  onFinish?: () => void;
  say(message: string): void;
  /** A layout given (tests, the kit): nothing measured. */
  layout?: FrameLayout;
}

/** Whether the key comes from a place that types (a field, a text being written). */
const typing = (e: KeyboardEvent) =>
  e.target instanceof HTMLElement &&
  (e.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName));

function useFullscreen(): [boolean, () => void] {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && document.fullscreenElement !== null);
  useEffect(() => {
    const f = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  const toggle = () =>
    void (
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.()
    )?.catch(() => {});
  return [on, toggle];
}

export function StudioView(p: StudioViewProps) {
  const { live, store, assets, say } = p;
  const book = useStudio(s => s.book);
  const writable = useStudio(s => s.writable);
  const versions = useStudio(s => s.versions);
  const current = useStudio(s => s.current);
  const [grid, setGrid] = useState(false);
  const [lowSeen, seeLow] = useSeen('studio-low');
  const [bigSeen, seeBig] = useSeen(`studio-big:${book.id}`);
  const [full, toggleFull] = useFullscreen();
  const set = live.s.getState().set;
  const { onPreview } = p;

  const api = useMemo<VersionsApi>(
    () => ({
      list: () => store.versions(book.id),
      cover: v => store.versionCover(book.id, v),
      save: async name => {
        await live.saver.flush();
        return store.saveVersion(book.id, { name, origin: 'manual' });
      },
      restore: async v => {
        await live.saver.flush();
        await store.restore(book.id, v);
      },
      remove: v => store.removeVersion(book.id, v),
      read: null,
    }),
    [store, book.id, live],
  );

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (writable) set({ versions: 'save' });
      } else if (ctrl && e.key === 'Enter' && onPreview) {
        e.preventDefault();
        onPreview(live.s.getState().current);
      } else if ((e.key === 'PageUp' || e.key === 'PageDown') && !typing(e)) {
        e.preventDefault();
        step(live, e.key === 'PageUp' ? -1 : 1);
      }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [live, set, writable, onPreview]);

  const actions = (layout: FrameLayout): AppFrameAction[] => [
    ...(layout.width === 'narrow'
      ? [
          {
            id: 'versions',
            label: 'Versions…',
            icon: 'history' as const,
            fold: 'narrow' as const,
            onClick: () => set({ versions: 'all' }),
          },
        ]
      : []),
    {
      id: 'preview',
      label: 'Voir le livre',
      icon: 'bookOpen',
      labelFrom: 'wide',
      blocked: onPreview ? null : PREVIEW_SOON,
      onClick: () => onPreview?.(current),
    },
    ...(layout.width === 'wide'
      ? []
      : [
          {
            id: 'props',
            label: 'Propriétés',
            icon: 'sliders' as const,
            onClick: () => set({ propsOpen: !live.s.getState().propsOpen }),
          },
        ]),
    {
      id: 'full',
      label: full ? 'Quitter le plein écran' : 'Plein écran',
      icon: 'fullscreen',
      fold: 'narrow',
      onClick: toggleFull,
    },
    {
      id: 'finish',
      label: 'Terminer',
      icon: 'send',
      primary: true,
      blocked: p.onFinish ? null : FINISH_SOON,
      onClick: () => p.onFinish?.(),
    },
  ];

  const rename = () => set({ propsOpen: true, propsTab: 'page', naming: true });
  const body = (layout: FrameLayout) => {
    const wide = layout.width === 'wide';
    return (
      <div className={cls('mph-studio-body', `is-${layout.width}`, layout.low && 'is-low')}>
        {p.notes}
        {layout.low && !lowSeen && (
          <Note className="mph-studio-note mph-low-note">
            {LOW_NOTE}{' '}
            <Button size="xs" variant="ghost" icon="fullscreen" onClick={toggleFull}>
              Plein écran
            </Button>
            <Button size="xs" variant="ghost" onClick={seeLow}>
              Compris
            </Button>
          </Note>
        )}
        {book.pages.length - 2 > BIG_BOOK_PAGES && !bigSeen && (
          <Note tone="pending" className="mph-studio-note">
            {BIG_BOOK}{' '}
            <Button size="xs" variant="ghost" onClick={seeBig}>
              Compris
            </Button>
          </Note>
        )}
        <div className="mph-studio-main">
          {wide && <PageList live={live} shape="column" onRename={rename} say={say} />}
          <div className="mph-editor-pane">
            <EditorPane live={live} assets={assets} say={say} {...(onPreview && { onPreview })} />
            {grid && <PageList live={live} shape="grid" onGrid={setGrid} onRename={rename} say={say} />}
          </div>
          {wide && <PropsPane live={live} assets={assets} column say={say} />}
        </div>
        {!wide && !layout.low && <PageList live={live} shape="strip" onGrid={setGrid} onRename={rename} say={say} />}
        {!wide && <PropsPane live={live} assets={assets} column={false} say={say} />}
      </div>
    );
  };
  return (
    <AppFrame
      label="Ma Petite Histoire"
      title={<BookTitle live={live} />}
      status={<SaveStatus live={live} />}
      back={{ label: 'Retour', onClick: p.onBack }}
      middle={
        <div className="mph-bar-middle">
          <PageNav live={live} onGrid={() => setGrid(g => !g)} />
          <VersionsMenu
            api={api}
            title={book.title}
            window={versions}
            onWindow={w => set({ versions: w })}
            onRestored={p.onRestored}
            blocked={writable ? null : 'Ce livre est en lecture seule.'}
          />
        </div>
      }
      actions={actions}
      scroll={false}
      className="mph-studio"
      {...(p.layout && { layout: p.layout })}
    >
      {layout => body(layout)}
    </AppFrame>
  );
}
