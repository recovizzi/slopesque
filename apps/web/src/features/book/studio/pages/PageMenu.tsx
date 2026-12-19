// A page's menu (openspec add-book-app, book-app « Liste des pages »; spec F-053, F-055, F-056, F-066): by a right
// click or Shift+F10 on its thumbnail, its « ⋯ », and the « ▾ » of the page's name over the editor — Ouvrir,
// Vérifier (an alert still to check: the Impression tab on this page, F-097d), Renommer, Dupliquer, Insérer une page
// (vierge ou texte) avant / après, Faire de cette page une page texte (a page that is none: its layers kept), Ajuster
// la zone aux marges (a text page), Appliquer le fond à la planche / au livre, Supprimer. What a page allows is the
// model's (`pageCan`): a cover is neither copied, removed nor preceded; the blank page added is not offered a copy here
// (« + Page › Dupliquer la page ouverte » makes it a page like the others).
// « + Page »: a blank page, a text page or a copy of the open one, after it.
import { isCover, isTextPage, MAX_PAGE_LAYERS, pageCan } from '@slopesque/book';
import { Button, IconButton, MenuButton, MenuItem, MenuSection } from '../../../../design';
import { fitPageZone, makeTextPage, type TextPageResult } from '../actions';
import type { Live } from '../../session/live';
import { goTo } from '../../session/pages';
import { indexOf, useStudio } from '../../session/state';
import { applyBackground, duplicate, insert, remove } from '../../session/structure';

export interface PageMenuItemsProps {
  live: Live;
  id: string;
  close(): void;
  /** The page's name to be changed (the properties' Page tab). */
  onRename(): void;
  /** What a change says (a toast). */
  say(message: string): void;
}

/** « Vérifier »: the page open, the properties on their Impression tab, on this page. */
function verify(live: Live, id: string) {
  goTo(live, id);
  live.s.getState().set({ propsOpen: true, propsTab: 'print', printFilter: 'page' });
}

/** What « Faire de cette page une page texte » says when it does nothing. */
const NOT_MADE: Record<Exclude<TextPageResult, 'made'>, string> = {
  cover: 'Une couverture ne devient pas une page texte.',
  already: 'Cette page est déjà une page texte.',
  full: `Pas de place pour la zone de texte : une page a ${MAX_PAGE_LAYERS} calques au plus.`,
  unread: 'Cette page ne se lit pas.',
};

export function PageMenuItems({ live, id, close, onRename, say }: PageMenuItemsProps) {
  const book = useStudio(s => s.book);
  const writable = useStudio(s => s.writable);
  // a page not read yet may be one: the action says so
  const textPage = useStudio(s => {
    const page = s.slots.get(id)?.page;
    return !!page && isTextPage(page);
  });
  const at = indexOf(book, id);
  const ref = book.pages[at];
  if (!ref) return null;
  const act = (f: () => unknown) => () => {
    close();
    void f();
  };
  const can = pageCan(book, at);
  const cover = isCover(ref.role);
  const before = Math.max(1, at);
  const after = can.insertAfter ? at + 1 : at;
  const toText = async () => {
    const r = await makeTextPage(live, id);
    if (r === 'made') goTo(live, id);
    else say(NOT_MADE[r]);
  };
  const background = (to: 'spread' | 'book') => async () => {
    const n = await applyBackground(live, id, to);
    say(n ? `Fond appliqué à ${n} page${n > 1 ? 's' : ''}.` : 'Aucune page à changer.');
  };
  return (
    <>
      <MenuItem icon="bookOpen" onClick={act(() => goTo(live, id))}>
        Ouvrir
      </MenuItem>
      {ref.printAlerts.warn + ref.printAlerts.danger > 0 && (
        <MenuItem icon="printer" onClick={act(() => verify(live, id))}>
          Vérifier
        </MenuItem>
      )}
      {writable && (
        <>
          <MenuItem icon="pencil" onClick={act(onRename)}>
            Renommer la page
          </MenuItem>
          {can.duplicate && ref.role !== 'filler' && (
            <MenuItem icon="copy" onClick={act(() => duplicate(live, id))}>
              Dupliquer
            </MenuItem>
          )}
          <MenuSection title="Insérer une page">
            {can.insertBefore && (
              <MenuItem icon="plus" onClick={act(() => insert(live, before, 'blank'))}>
                Page vierge avant
              </MenuItem>
            )}
            {can.insertAfter && (
              <MenuItem icon="plus" onClick={act(() => insert(live, after, 'blank'))}>
                Page vierge après
              </MenuItem>
            )}
            {can.insertBefore && (
              <MenuItem icon="pageText" onClick={act(() => insert(live, before, 'text'))}>
                Page texte avant
              </MenuItem>
            )}
            {can.insertAfter && (
              <MenuItem icon="pageText" onClick={act(() => insert(live, after, 'text'))}>
                Page texte après
              </MenuItem>
            )}
          </MenuSection>
          {!cover && !textPage && (
            <MenuItem icon="pageText" onClick={act(toText)}>
              Faire de cette page une page texte
            </MenuItem>
          )}
          {textPage && (
            <MenuItem icon="pageText" onClick={act(async () => say(await fitPageZone(live, id)))}>
              Ajuster la zone aux marges
            </MenuItem>
          )}
          <MenuItem icon="spreads" onClick={act(background('spread'))}>
            Appliquer le fond à la planche
          </MenuItem>
          <MenuItem icon="book" onClick={act(background('book'))}>
            Appliquer le fond à tout le livre
          </MenuItem>
          {can.remove && (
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
  const copy = pageCan(book, at).duplicate;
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
          {copy && (
            <MenuItem icon="copy" onClick={() => (close(), void duplicate(live, current))}>
              Dupliquer la page ouverte
            </MenuItem>
          )}
        </>
      )}
    </MenuButton>
  );
}
