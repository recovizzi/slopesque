// The studio of a book (openspec add-book-app, book-app « Atelier », « Barre du livre », « Gros livres »; spec F-059,
// F-059g, F-059h, F-058, F-046): the book's bar over the panel's whole width — the title and its saving state,
// « ‹ 3 / 14 › », « Versions ▾ », « Voir le livre », « Propriétés », « Plein écran », « Terminer » (the rare ones in
// « ⋯ » when narrow) — and under it, by the room there is (AppFrame's layouts): wide (≥ 900 px), the pages in a column
// on the left, the page's editor, the properties in a column on the right; normal and narrow, the editor over a strip
// of pages, the properties in a drawer; low (< 460 px high), the strip folded into « ‹ 3 / 14 › » and a note, once, to
// make the panel bigger. « ⊞ » shows every page over the editor (Échap closes it). A sound file dropped anywhere on
// it opens the import window. PageUp / PageDown change the page, Ctrl+S keeps a version, Ctrl+Entrée — or Tab with the
// focus on the page — shows the book.
import { useEffect, useState, type ReactNode } from 'react';
import { AppFrame, DropZone, cls, useEscape, type AppFrameAction, type FrameLayout } from '../../../design';
import type { BookStore } from '../storage';
import type { BookAssets } from './assets';
import { BookTitle, PageNav, SaveStatus } from './bar';
import { EditorPane } from './EditorPane';
import { PageList } from './pages/PageList';
import { PropsPane } from './props/PropsPane';
import type { Live } from './session/live';
import { useStudio } from './session/state';
import { askImport, isSoundFile, isSoundType } from './sounds/import';
import { ImportSound } from './sounds/ImportSound';
import { StudioNotes } from './StudioNotes';
import { useStudioKeys } from './useStudioKeys';
import { useVersionsApi } from './versions/useVersionsApi';
import { VersionsMenu } from './versions/VersionsMenu';

/** Why « Terminer » waits in a book read only here. */
export const READ_ONLY_FINISH = 'Ce livre est ouvert ailleurs : termine-le là-bas.';

export interface StudioViewProps {
  live: Live;
  store: BookStore;
  assets: BookAssets;
  /** The notes the opening says (read only, pages repaired). */
  notes: ReactNode;
  onBack(): void;
  /** A version restored: the book opened again. */
  onRestored(): void;
  /** « Voir le livre » on a page. */
  onPreview(pageId: string): void;
  /** « Ouvrir en lecture » of a version. */
  onRead(versionId: string): void;
  /** « Terminer »: the outputs' window. */
  onFinish: () => void;
  say(message: string): void;
  /** A layout given (tests, the kit): nothing measured. */
  layout?: FrameLayout;
}

function useFullscreen(): [boolean, () => void] {
  const [on, setOn] = useState(() => typeof document !== 'undefined' && document.fullscreenElement !== null);
  useEffect(() => {
    const f = () => setOn(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  // a refusal (no gesture of the player's, a browser that does not allow it) leaves the panel as it is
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
  const thumbsBusy = useStudio(s => s.thumbsBusy);
  const [grid, setGrid] = useState(false);
  // the grid of the pages over the editor: closed by Échap, before what is under it
  useEscape(() => setGrid(false), grid);
  const [full, toggleFull] = useFullscreen();
  const set = live.s.getState().set;
  const { onPreview, onRead } = p;
  const api = useVersionsApi(live, store, book.id, onRead);
  useStudioKeys(live, writable, onPreview);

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
      onClick: () => onPreview(current),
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
      blocked: writable ? null : READ_ONLY_FINISH,
      onClick: p.onFinish,
    },
  ];

  const rename = () => set({ propsOpen: true, propsTab: 'page', naming: true });
  const body = (layout: FrameLayout) => {
    const wide = layout.width === 'wide';
    return (
      // a sound file dropped anywhere on the studio, the page too: the window that brings it in
      <DropZone
        className={cls('mph-studio-body', `is-${layout.width}`, layout.low && 'is-low')}
        label="Dépose ton son"
        icon="music"
        enabled={writable}
        accept={isSoundFile}
        acceptType={isSoundType}
        onFile={file => askImport(live, { kind: 'new', file })}
      >
        {p.notes}
        <StudioNotes bookId={book.id} pages={book.pages.length} low={layout.low} onFullscreen={toggleFull} />
        <div className="mph-studio-main" aria-busy={thumbsBusy || undefined}>
          {wide && <PageList live={live} shape="column" onRename={rename} say={say} />}
          <div className="mph-editor-pane">
            <EditorPane live={live} assets={assets} say={say} />
            {grid && <PageList live={live} shape="grid" onGrid={setGrid} onRename={rename} say={say} />}
          </div>
          {wide && <PropsPane live={live} assets={assets} column say={say} onPreview={onPreview} />}
        </div>
        {!wide && !layout.low && <PageList live={live} shape="strip" onGrid={setGrid} onRename={rename} say={say} />}
        {!wide && <PropsPane live={live} assets={assets} column={false} say={say} onPreview={onPreview} />}
        <ImportSound live={live} assets={assets} say={say} />
      </DropZone>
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
