// The properties (openspec add-book-app, book-app « Propriétés de la page, du livre et des sons »; spec F-054, F-067,
// F-097d): four tabs, Page · Livre · Sons · Impression; in the wide studio a column on the right, in the normal and
// narrow ones a drawer on the right, closed by Échap or ✕. The Sons tab and the page's sounds in the Page tab are in
// sounds/; the Impression tab is PrintTab.
import { useEffect } from 'react';
import { Drawer, DrawerBody, IconButton, ScrollArea, Tabs, cls, escapeTaken } from '../../../../design';
import type { BookAssets } from '../../session/assets';
import type { Live } from '../../session/live';
import { useStudio } from '../../session/state';
import type { PropsTab } from '../../session/types';
import { PageSounds } from '../sounds/PageSounds';
import { SoundsTab } from '../sounds/SoundsTab';
import { BookTab } from './BookTab';
import { PageTab } from './PageTab';
import { PrintTab } from './PrintTab';

const TABS: { id: PropsTab; label: string }[] = [
  { id: 'page', label: 'Page' },
  { id: 'book', label: 'Livre' },
  { id: 'sounds', label: 'Sons' },
  { id: 'print', label: 'Impression' },
];

export interface PropsPaneProps {
  live: Live;
  assets: BookAssets;
  /** A column (wide), or a drawer. */
  column: boolean;
  say(message: string): void;
  /** « Écouter depuis cette page »: the preview on that page's spread. */
  onPreview(pageId: string): void;
}

function Body({ live, assets, say, onPreview }: Omit<PropsPaneProps, 'column'>) {
  const tab = useStudio(s => s.propsTab);
  const naming = useStudio(s => s.naming);
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={t => live.s.getState().set({ propsTab: t })} className="mph-props-tabs" />
      <div className="mph-props-body" role="tabpanel" aria-label={TABS.find(t => t.id === tab)?.label}>
        {tab === 'page' && (
          <PageTab
            live={live}
            assets={assets}
            say={say}
            naming={naming}
            sounds={<PageSounds live={live} onPreview={onPreview} />}
          />
        )}
        {tab === 'book' && <BookTab live={live} assets={assets} say={say} />}
        {tab === 'sounds' && <SoundsTab live={live} assets={assets} say={say} onPreview={onPreview} />}
        {tab === 'print' && <PrintTab live={live} />}
      </div>
    </>
  );
}

export function PropsPane({ live, assets, column, say, onPreview }: PropsPaneProps) {
  const open = useStudio(s => s.propsOpen);
  const close = () => live.s.getState().set({ propsOpen: false, naming: false });
  useEffect(() => {
    if (column || !open) return;
    // before the editor's own Échap (caught first), unless a menu, a popover or a window over it is the one to close
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || escapeTaken()) return;
      if (e.target instanceof Element && e.target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return;
      e.preventDefault();
      e.stopPropagation();
      live.s.getState().set({ propsOpen: false, naming: false });
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [column, open, live]);
  const body = <Body live={live} assets={assets} say={say} onPreview={onPreview} />;
  if (column)
    return (
      <aside className="mph-props is-column" aria-label="Propriétés">
        <ScrollArea className="mph-props-scroll" viewClassName="mph-props-view">
          {body}
        </ScrollArea>
      </aside>
    );
  return (
    <Drawer side="right" open={open} onClose={close} className={cls('mph-props', 'is-drawer')}>
      <header className="mph-props-head">
        <h2 className="mph-props-title">Propriétés</h2>
        <IconButton icon="close" label="Fermer les propriétés" tip onClick={close} />
      </header>
      {open && <DrawerBody>{body}</DrawerBody>}
    </Drawer>
  );
}
