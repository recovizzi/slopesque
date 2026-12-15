// The home of Ma Petite Histoire (openspec add-book-app, « Accueil »): the frame (its name, Paramètres), the tools —
// the search (`/` or Ctrl+F), « Filtres », « Nouveau livre ▾ » (a new book, or a `.mph` imported) —, the active
// filters, the backup reminder, the books as cards, the line that says where they are kept and what they weigh; empty:
// the invitation to make the first one. A `.mph` dropped anywhere on it is imported; any other file is handed on too,
// for its host to say why it is refused.
import { backupDue, daysSince, type ProjectMeta } from '@slopesque/book';
import { useRef, useState } from 'react';
import {
  AppFrame,
  Button,
  DropZone,
  EmptyState,
  FileInput,
  Icon,
  LoadingState,
  MenuButton,
  MenuItem,
  Note,
  SearchField,
  useNow,
  type FrameLayout,
} from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { MEMORY_ONLY, type StoreKind } from '../storage';
import { BookCard, type CardAction } from './BookCard';
import { FilterChips, FiltersMenu, isFiltered } from './Filters';
import { NO_FILTERS, shownBooks, type HomeFilters } from './model';
import type { ListedBook } from './useBookList';

export const isMph = (f: File) => /\.mph$/i.test(f.name);
/** Every dropped file goes to `onImport`: a wrong one is refused there, with its message, not ignored. */
const anyFile = () => true;

export interface HomeProps {
  books: readonly ListedBook[];
  loaded: boolean;
  bytes: number;
  kind: StoreKind;
  autoBackup: boolean;
  /** The reminder put off for this panel's life (« Plus tard »). */
  later: boolean;
  onLater: () => void;
  onNew: () => void;
  onImport: (file: File) => void;
  onSettings: () => void;
  onAction: (id: string, a: CardAction) => void;
  /** A drawn book added (the development build's: to try the preview on real pages). */
  onSample?: () => void;
  /** A frame's layout given (tests, kit): nothing measured. */
  layout?: FrameLayout;
}

const plural = (n: number, one: string, many: string) => `${n} ${n < 2 ? one : many}`;

/** The book the reminder names: the one not backed up for the longest. */
export function remindedBook(books: readonly ProjectMeta[], now: number): ProjectMeta | null {
  const due = books.filter(b => backupDue(b, now));
  due.sort((a, b) => (a.backupAt ?? a.createdAt).localeCompare(b.backupAt ?? b.createdAt));
  return due[0] ?? null;
}

function NewMenu({ onNew, onPick, onSample }: { onNew: () => void; onPick: () => void; onSample?: () => void }) {
  return (
    <MenuButton
      label="Nouveau livre"
      className="mph-new-menu"
      trigger={(open, toggle) => (
        <Button icon="plus" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          Nouveau livre <Icon name="chevronDown" size={14} />
        </Button>
      )}
    >
      {close => (
        <>
          <MenuItem icon="book" onClick={() => (close(), onNew())}>
            Nouveau livre…
          </MenuItem>
          <MenuItem icon="upload" onClick={() => (close(), onPick())}>
            Importer un projet .mph…
          </MenuItem>
          {onSample && (
            <MenuItem icon="spreads" onClick={() => (close(), onSample())}>
              Livre d’exemple
            </MenuItem>
          )}
        </>
      )}
    </MenuButton>
  );
}

export function Home(p: HomeProps) {
  const now = useNow(60_000);
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<HomeFilters>(NO_FILTERS);
  const picker = useRef<HTMLInputElement>(null);
  const pick = () => picker.current?.click();
  const shown = shownBooks(p.books, query, filters, now);
  const reminded = p.later ? null : remindedBook(p.books, now);
  const where = p.kind === 'memory' ? 'En mémoire seulement' : 'Dans ce navigateur';
  return (
    <AppFrame
      label="Ma Petite Histoire"
      title="Ma Petite Histoire"
      layout={p.layout}
      className="mph-home"
      actions={[{ id: 'settings', label: 'Paramètres', icon: 'settings', onClick: p.onSettings }]}
    >
      {layout => (
        <DropZone
          className="mph-home-body"
          label="Dépose un projet .mph"
          icon="upload"
          accept={anyFile}
          onFile={p.onImport}
        >
          <FileInput ref={picker} accept=".mph" onFiles={([f]) => f && p.onImport(f)} />
          {p.kind === 'memory' && <Note tone="danger">{MEMORY_ONLY}</Note>}
          {!p.loaded ? (
            <LoadingState>Chargement…</LoadingState>
          ) : p.books.length === 0 ? (
            <div className="mph-empty">
              <EmptyState icon="book" framed action={<Button onClick={p.onNew}>Créer mon premier livre</Button>}>
                Pas encore de livre. Un titre, un format, et c’est parti.
              </EmptyState>
              <Button variant="ghost" icon="upload" onClick={pick}>
                Importer un projet .mph
              </Button>
              {p.onSample && (
                <Button variant="ghost" icon="spreads" onClick={p.onSample}>
                  Livre d’exemple
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="mph-tools">
                <SearchField
                  className="mph-search"
                  shortcut={['/', 'Ctrl+F']}
                  placeholder="Chercher un titre, un auteur"
                  value={query}
                  onChange={setQuery}
                />
                <FiltersMenu value={filters} onChange={setFilters} wide={layout.width !== 'narrow'} />
                <NewMenu onNew={p.onNew} onPick={pick} onSample={p.onSample} />
              </div>
              <FilterChips value={filters} onChange={setFilters} />
              {reminded && (
                <Note tone="pending" className="mph-reminder">
                  « {reminded.title} » n’a pas de sauvegarde depuis{' '}
                  {plural(daysSince(reminded.backupAt ?? reminded.createdAt, now), 'jour', 'jours')}.
                  <span className="mph-reminder-actions">
                    <Button size="sm" icon="download" onClick={() => p.onAction(reminded.id, 'save')}>
                      Sauvegarder (.mph)
                    </Button>
                    <Button size="sm" variant="ghost" onClick={p.onLater}>
                      Plus tard
                    </Button>
                  </span>
                </Note>
              )}
              {shown.length ? (
                <ul className="mph-books" aria-label="Livres">
                  {shown.map(b => (
                    <BookCard key={b.id} book={b} now={now} onAction={a => p.onAction(b.id, a)} />
                  ))}
                </ul>
              ) : (
                <EmptyState
                  icon="search"
                  action={
                    isFiltered(filters) || query ? (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          setQuery('');
                          setFilters({ ...filters, shape: 'all', state: 'all' });
                        }}
                      >
                        Effacer les filtres
                      </Button>
                    ) : undefined
                  }
                >
                  Aucun livre ne correspond.
                </EmptyState>
              )}
            </>
          )}
          <p className="mph-where">
            <Icon name="file" size={14} />
            <span>
              {where} · {plural(p.books.length, 'livre', 'livres')} · {p.bytes ? formatBytes(p.bytes) : '0 Ko'} ·{' '}
              {p.autoBackup ? 'sauvegarde automatique' : 'sauvegardes à la main'}
            </span>
          </p>
        </DropZone>
      )}
    </AppFrame>
  );
}
