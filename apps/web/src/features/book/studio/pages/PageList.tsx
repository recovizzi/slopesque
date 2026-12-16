// The page list (openspec add-book-app, book-app « Liste des pages »; spec F-052, F-053, F-065): the pages grouped by
// spread (the cover alone on the right, 2 | 3…, the back cover alone on the left), in three shapes — `column` (the
// wide studio's left column), `strip` (under the editor in the normal and narrow studios, scrolled to keep the page
// open in the middle) and `grid` (« ⊞ »: every spread over the whole pane). Each shape has « + Page », the structure's
// Annuler / Rétablir and its way to the others. Only what is near shows its picture: the thumbnails are files.
import { spreadsOf, type Book } from '@slopesque/book';
import { useEffect, useRef } from 'react';
import { IconButton, ScrollArea, cls, cssVars } from '../../../../design';
import type { Live } from '../session/live';
import { goTo } from '../session/pages';
import { useStudio } from '../session/state';
import { move, redoStructure, undoStructure } from '../session/structure';
import { usePageDrag } from './drag';
import { AddPage, PageMenuItems } from './PageMenu';
import { PageThumb } from './PageThumb';

export type PageListShape = 'column' | 'strip' | 'grid';

export interface PageListProps {
  live: Live;
  shape: PageListShape;
  /** The grid opened, or closed (« ⊞ », ✕). */
  onGrid?: (open: boolean) => void;
  onRename(id: string): void;
  say(message: string): void;
}

/** The interior count, said in the column's head: « 12 + couverture ». */
const interior = (book: Book) => book.pages.filter(p => p.role === 'interior' || p.role === 'filler').length;

function StructureHistory({ live }: { live: Live }) {
  const undo = useStudio(s => s.undo.length > 0);
  const redo = useStudio(s => s.redo.length > 0);
  return (
    <>
      <IconButton icon="undo" label="Annuler (pages)" tip disabled={!undo} onClick={() => void undoStructure(live)} />
      <IconButton icon="redo" label="Rétablir (pages)" tip disabled={!redo} onClick={() => void redoStructure(live)} />
    </>
  );
}

export function PageList({ live, shape, onGrid, onRename, say }: PageListProps) {
  const book = useStudio(s => s.book);
  const current = useStudio(s => s.current);
  const busy = useStudio(s => s.thumbsBusy);
  const thumbs = useStudio(s => s.thumbs);
  const loading = useStudio(s => s.loading);
  const writable = useStudio(s => s.writable);
  const list = useRef<HTMLElement>(null);
  const drag = usePageDrag(list, (from, to) => void move(live, from, to));
  // the page open kept in view (in the middle of the strip)
  useEffect(() => {
    const el = list.current?.querySelector<HTMLElement>(`[data-page="${current}"]`);
    el?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [current, shape]);
  const last = book.pages.length - 1;
  const thumb = (index: number | null) =>
    index === null ? (
      <span className="mph-thumb-gap" />
    ) : (
      <PageThumb
        key={book.pages[index].id}
        book={book}
        index={index}
        src={thumbs.get(book.pages[index].id) ?? null}
        current={book.pages[index].id === current}
        loading={loading.has(book.pages[index].id)}
        drag={drag}
        movable={writable && index > 0 && index < last && book.pages[index].role !== 'filler'}
        onOpen={() => {
          goTo(live, book.pages[index].id);
          if (shape === 'grid') onGrid?.(false);
        }}
        menu={close => (
          <PageMenuItems
            live={live}
            id={book.pages[index].id}
            close={close}
            onRename={() => onRename(book.pages[index].id)}
            say={say}
          />
        )}
      />
    );
  return (
    <section
      className={cls('mph-pages', `is-${shape}`)}
      aria-label="Pages"
      aria-busy={busy || undefined}
      style={cssVars({ 'mph-page-ratio': `${book.format.trimMm.w} / ${book.format.trimMm.h}` })}
    >
      {shape !== 'strip' && (
        <header className="mph-pages-head">
          <h2 className="mph-pages-title">Pages</h2>
          <span className="mph-pages-count">{interior(book)} + couverture</span>
          {writable && <StructureHistory live={live} />}
          {shape === 'grid' && <IconButton icon="close" label="Fermer la grille" tip onClick={() => onGrid?.(false)} />}
        </header>
      )}
      <ScrollArea
        ref={list}
        orientation={shape === 'strip' ? 'horizontal' : 'vertical'}
        className="mph-pages-scroll"
        viewClassName="mph-pages-list"
        measureOn={book.pages.length}
      >
        {spreadsOf(book.pages).map(sp => (
          <div key={`${sp.left}-${sp.right}`} className="mph-spread">
            {thumb(sp.left)}
            {thumb(sp.right)}
          </div>
        ))}
      </ScrollArea>
      <footer className="mph-pages-foot">
        {writable && <AddPage live={live} compact={shape === 'strip'} />}
        {shape === 'strip' && writable && <StructureHistory live={live} />}
        {shape === 'strip' && <IconButton icon="apps" label="Toutes les pages" tip onClick={() => onGrid?.(true)} />}
      </footer>
    </section>
  );
}
