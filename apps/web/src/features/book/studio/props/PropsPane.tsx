// The properties (openspec add-book-app, book-app « Propriétés de la page, du livre et des sons »; spec F-054, F-067):
// three tabs, Page · Livre · Sons; in the wide studio a column on the right, in the normal and narrow ones a drawer on
// the right, closed by Échap or ✕. The Sons tab is the sounds' (D-SOUND): until they come, a clean slot.
import { useEffect, type ReactNode } from 'react';
import { Drawer, DrawerBody, EmptyState, IconButton, ScrollArea, Tabs, cls } from '../../../../design';
import type { BookAssets } from '../assets';
import type { Live } from '../session/live';
import { useStudio, type PropsTab } from '../session/state';
import { BookTab } from './BookTab';
import { PageTab } from './PageTab';

const TABS: { id: PropsTab; label: string }[] = [
  { id: 'page', label: 'Page' },
  { id: 'book', label: 'Livre' },
  { id: 'sounds', label: 'Sons' },
];

export interface PropsPaneProps {
  live: Live;
  assets: BookAssets;
  /** A column (wide), or a drawer. */
  column: boolean;
  say(message: string): void;
  /** The sounds' parts, when they come: the Sons tab, and the page's sounds in the Page tab. */
  sounds?: { tab: ReactNode; page: ReactNode };
}

function Body({ live, assets, say, sounds }: Omit<PropsPaneProps, 'column'>) {
  const tab = useStudio(s => s.propsTab);
  const naming = useStudio(s => s.naming);
  return (
    <>
      <Tabs tabs={TABS} value={tab} onChange={t => live.s.getState().set({ propsTab: t })} className="mph-props-tabs" />
      <div className="mph-props-body" role="tabpanel" aria-label={TABS.find(t => t.id === tab)?.label}>
        {tab === 'page' && <PageTab live={live} assets={assets} say={say} naming={naming} sounds={sounds?.page} />}
        {tab === 'book' && <BookTab live={live} assets={assets} say={say} />}
        {tab === 'sounds' &&
          (sounds?.tab ?? (
            <EmptyState icon="music" className="mph-sounds-soon">
              Les sons du livre arrivent bientôt ici.
            </EmptyState>
          ))}
      </div>
    </>
  );
}

export function PropsPane({ live, assets, column, say, sounds }: PropsPaneProps) {
  const open = useStudio(s => s.propsOpen);
  const close = () => live.s.getState().set({ propsOpen: false, naming: false });
  useEffect(() => {
    if (column || !open) return;
    // before the editor's own Échap (caught first), unless a menu or a window over it is the one to close
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest('[role="menu"], [role="listbox"], [role="dialog"]')) return;
      e.preventDefault();
      e.stopPropagation();
      live.s.getState().set({ propsOpen: false, naming: false });
    };
    addEventListener('keydown', key, true);
    return () => removeEventListener('keydown', key, true);
  }, [column, open, live]);
  const body = <Body live={live} assets={assets} say={say} sounds={sounds} />;
  if (column)
    return (
      <aside className="mph-props is-column" aria-label="Propriétés">
        <ScrollArea viewClassName="mph-props-view">{body}</ScrollArea>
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
