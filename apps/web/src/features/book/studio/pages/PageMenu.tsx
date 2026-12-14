// A page's menu (openspec add-book-app, book-app « Liste des pages »; spec F-053, F-055, F-056, F-066): by a right
// click or a long press on its thumbnail, its « ⋯ », and the « ▾ » of the page's name over the editor — Ouvrir,
// Renommer, Dupliquer, Insérer une page (vierge ou texte) avant / après, Changer en page texte, Appliquer le fond à la
// planche / au livre, Supprimer. A cover is neither copied, removed nor preceded; the blank page added is not copied.
// « + Page »: a blank page, a text page or a copy of the open one, after it.
import type { PageRef } from '@slopesque/book';
import { Button, IconButton, MenuButton, MenuItem, MenuSection } from '../../../../design';
import { makeTextPage } from '../actions';
import type { Live } from '../session/live';
import { goTo } from '../session/pages';
import { indexOf, useStudio } from '../session/state';
import { applyBackground, duplicate, insert, remove } from '../session/structure';

export interface PageMenuItemsProps {
  live: Live;
  id: string;
  close(): void;
  /** The page's name to be changed (the properties' Page tab). */
  onRename(): void;
  /** What a change says (a toast). */
  say(message: string): void;
}

const isCover = (r: PageRef) => r.role === 'cover-front' || r.role === 'cover-back';

export function PageMenuItems({ live, id, close, onRename, say }: PageMenuItemsProps) {
  const book = useStudio(s => s.book);
  const writable = useStudio(s => s.writable);
  const at = indexOf(book, id);
  const ref = book.pages[at];
  if (!ref) return null;
  const act = (f: () => unknown) => () => {
    close();
    void f();
  };
  const cover = isCover(ref);
  const front = ref.role === 'cover-front';
  const back = ref.role === 'cover-back';
  const before = Math.max(1, at);
  const after = back ? at : at + 1;
  const background = (to: 'spread' | 'book') => async () => {
    const n = await applyBackground(live, id, to);
    say(n ? `Fond appliqué à ${n} page${n > 1 ? 's' : ''}.` : 'Aucune page à changer.');
  };
  return (
    <>
      <MenuItem icon="bookOpen" onClick={act(() => goTo(live, id))}>
        Ouvrir
      </MenuItem>
      {writable && (
        <>
          <MenuItem icon="pencil" onClick={act(onRename)}>
            Renommer la page
          </MenuItem>
          {!cover && ref.role !== 'filler' && (
            <MenuItem icon="copy" onClick={act(() => duplicate(live, id))}>
              Dupliquer
            </MenuItem>
          )}
          <MenuSection title="Insérer une page">
            {!front && (
              <MenuItem icon="plus" onClick={act(() => insert(live, before, 'blank'))}>
                Page vierge avant
              </MenuItem>
            )}
            {!back && (
              <MenuItem icon="plus" onClick={act(() => insert(live, after, 'blank'))}>
                Page vierge après
              </MenuItem>
            )}
            {!front && (
              <MenuItem icon="pageText" onClick={act(() => insert(live, before, 'text'))}>
                Page texte avant
              </MenuItem>
            )}
            {!back && (
              <MenuItem icon="pageText" onClick={act(() => insert(live, after, 'text'))}>
                Page texte après
              </MenuItem>
            )}
          </MenuSection>
          {!cover && (
            <MenuItem icon="pageText" onClick={act(async () => (await makeTextPage(live, id)) && goTo(live, id))}>
              Changer en page texte
            </MenuItem>
          )}
          <MenuItem icon="spreads" onClick={act(background('spread'))}>
            Appliquer le fond à la planche
          </MenuItem>
          <MenuItem icon="book" onClick={act(background('book'))}>
            Appliquer le fond à tout le livre
          </MenuItem>
          {!cover && (
            <MenuItem icon="trash" danger onClick={act(() => remove(live, id))}>
              Supprimer la page
            </MenuItem>
          )}
        </>
      )}
    </>
  );
}

/** « + Page »: after the page open. */
export function AddPage({ live, compact }: { live: Live; compact?: boolean }) {
  const book = useStudio(s => s.book);
  const current = useStudio(s => s.current);
  const at = indexOf(book, current);
  const after = Math.min(Math.max(1, at + 1), book.pages.length - 1);
  const cover = at === 0 || at === book.pages.length - 1;
  return (
    <MenuButton
      label="Ajouter une page"
      side="top"
      className="mph-add-page"
      trigger={(open, toggle) =>
        compact ? (
          <IconButton
            icon="plus"
            label="Ajouter une page"
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
          />
        ) : (
          <Button size="sm" variant="ghost" icon="plus" aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
            Page
          </Button>
        )
      }
    >
      {close => (
        <>
          <MenuItem icon="file" onClick={() => (close(), void insert(live, after, 'blank'))}>
            Page vierge
          </MenuItem>
          <MenuItem icon="pageText" onClick={() => (close(), void insert(live, after, 'text'))}>
            Page texte
          </MenuItem>
          {!cover && (
            <MenuItem icon="copy" onClick={() => (close(), void duplicate(live, current))}>
              Dupliquer la page ouverte
            </MenuItem>
          )}
        </>
      )}
    </MenuButton>
  );
}
