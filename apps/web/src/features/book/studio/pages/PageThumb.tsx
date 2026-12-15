// A page in the page list (openspec add-book-app, book-app « Liste des pages », « Gros livres »; spec F-052, F-046):
// its thumbnail (a blank sheet until it has one), its number under it (C1, 1…, C4), the page open circled, the dots
// of a sound placed on it and of the print check, the blank page added in dashes, « À vérifier » after a copy to
// another format, a discreet sign while it is read. A button: a click opens it; its menu by a right click, a long
// press or Shift+F10 (ContextMenu); moved by the pointer or Alt + arrows (drag.ts).
import { cueOf, pageLabel, type Book } from '@slopesque/book';
import type { ReactNode } from 'react';
import { ContextMenu, Icon, Pressable, cls } from '../../../../design';
import { alertsLabel, PrintDot } from '../../print-check/PrintDot';
import type { PageDrag } from './drag';

export interface PageThumbProps {
  book: Book;
  index: number;
  src: string | null;
  current: boolean;
  loading: boolean;
  drag: PageDrag;
  movable: boolean;
  onOpen(): void;
  menu(close: () => void): ReactNode;
}

export function PageThumb({ book, index, src, current, loading, drag, movable, onOpen, menu }: PageThumbProps) {
  const ref = book.pages[index];
  const label = pageLabel(book.pages, index);
  const sound = cueOf(book.sound, ref.id) !== null;
  const name = ref.role === 'filler' ? `${ref.name} (ajoutée pour un nombre pair)` : ref.name;
  const alerts = ref.printAlerts.warn + ref.printAlerts.danger;
  // what its dots and its tag show, said too: the button's name hides what is inside it
  const said = [name, label, sound && 'un son posé', alerts > 0 && alertsLabel(alerts), ref.review && 'à vérifier'];
  return (
    <ContextMenu label={`Page ${label}`} items={menu}>
      <Pressable
        className={cls(
          'mph-thumb',
          current && 'is-current',
          ref.role === 'filler' && 'is-filler',
          drag.from === index && 'is-held',
          drag.over === index && drag.from !== index && 'is-drop',
        )}
        data-index={index}
        data-page={ref.id}
        aria-current={current ? 'page' : undefined}
        aria-label={said.filter(Boolean).join(', ')}
        onClick={onOpen}
        {...drag.props(index, movable)}
      >
        <span className="mph-thumb-sheet">
          {src ? <img src={src} alt="" draggable={false} /> : <span className="mph-thumb-blank" />}
          {loading && <span className="mph-thumb-loading" aria-hidden="true" />}
          <span className="mph-thumb-dots">
            {sound && <Icon name="music" size={12} />}
            <PrintDot {...ref.printAlerts} />
          </span>
          {ref.review && <span className="mph-thumb-review">À vérifier</span>}
        </span>
        <span className="mph-thumb-label">{label}</span>
      </Pressable>
    </ContextMenu>
  );
}
