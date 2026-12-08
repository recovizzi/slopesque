// The Stickers et emoji app's head: the two tabs with their counts, « Ajouter », the emoji's search or the stickers'
// hint, and the sort menu (given by the app, which keeps each tab's order).
import type { ReactNode, RefObject } from 'react';
import { LIBRARY_LIMITS } from '@slopesque/shared';
import { Button, FileInput, Note, Tabs, TextInput, cls } from '../../design';
import type { LibraryTab } from './open';

const Count = ({ n, max }: { n: number; max: number }) => (
  <span className={cls('lib-count', n >= max && 'is-full')}>
    {n}/{max}
  </span>
);

export function LibraryHead({
  tab,
  onTab,
  have,
  canAdd,
  addTitle,
  onAdd,
  onFiles,
  fileRef,
  query,
  onQuery,
  showTools,
  sort,
}: {
  tab: LibraryTab;
  onTab: (t: LibraryTab) => void;
  have: Record<LibraryTab, number>;
  canAdd: boolean;
  addTitle: string;
  onAdd: () => void;
  onFiles: (files: readonly File[]) => void;
  fileRef: RefObject<HTMLInputElement | null>;
  query: string;
  onQuery: (q: string) => void;
  showTools: boolean;
  sort: ReactNode;
}) {
  return (
    <div className="lib-head">
      <Tabs
        value={tab}
        onChange={onTab}
        className="lib-tabs"
        tabs={[
          {
            id: 'stickers',
            label: (
              <>
                Stickers <Count n={have.stickers} max={LIBRARY_LIMITS.stickers} />
              </>
            ),
            title: 'Stickers',
          },
          {
            id: 'emoji',
            label: (
              <>
                Emoji <Count n={have.emoji} max={LIBRARY_LIMITS.emoji} />
              </>
            ),
            title: 'Emoji',
          },
        ]}
      >
        <Button size="sm" icon="plus" className="lib-add" disabled={!canAdd} title={addTitle} onClick={onAdd}>
          Ajouter
        </Button>
      </Tabs>
      <FileInput ref={fileRef} accept="image/*" multiple onFiles={onFiles} data-library-files />
      {showTools && tab === 'emoji' && (
        <div className="lib-tools">
          <TextInput
            type="search"
            className="lib-search"
            placeholder="Chercher un emoji par son nom"
            value={query}
            onChange={e => onQuery(e.target.value)}
            aria-label="Chercher un emoji"
            spellCheck={false}
          />
          {sort}
        </div>
      )}
      {showTools && tab === 'stickers' && (
        <div className="lib-tools">
          <Note as="span" className="lib-help">
            Clique un sticker pour l’envoyer ou le supprimer ; glisse ou colle une image ici pour en ajouter.
          </Note>
          {sort}
        </div>
      )}
    </div>
  );
}
