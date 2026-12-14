// A book on the home (openspec add-book-app, « Accueil »): its cover at its format's ratio, its title and author, its
// format and pages, the page being edited, « modifié il y a 2 h », the badge of its online copy, the backup reminder;
// its menu — « ⋯ », a right click, a long press, Shift+F10 — Ouvrir, Renommer, Dupliquer, Dupliquer vers un autre
// format, Télécharger le projet (.mph), Supprimer, and what it weighs. A click opens it.
import { backupDue, daysSince, type BookShape } from '@slopesque/book';
import {
  Badge,
  ContextMenu,
  Icon,
  IconButton,
  MenuButton,
  MenuItem,
  MenuSection,
  Pressable,
  cls,
  type IconName,
} from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { editedAgo, pagesLabel, publishBadge, SHAPE_NAMES } from './model';
import type { ListedBook } from './useBookList';

/** `preview`: « Voir le livre », the development build's only (until the studio's bar opens it). */
export type CardAction = 'open' | 'preview' | 'rename' | 'duplicate' | 'reshape' | 'save' | 'delete';

export const SHAPE_ICONS: Record<BookShape, IconName> = {
  square: 'formatSquare',
  portrait: 'formatPortrait',
  landscape: 'formatLandscape',
};

/** « Dupliquer vers un autre format » arrives with the studio (the pages reframed by the drawing's model). */
export const RESHAPE_LATER = 'Arrive avec l’atelier.';

export interface BookCardProps {
  book: ListedBook;
  now: number;
  onAction: (a: CardAction) => void;
}

function Items({ book, act }: { book: ListedBook; act: (a: CardAction) => void }) {
  return (
    <MenuSection title={`${book.title} · ${formatBytes(book.bytes)}`}>
      <MenuItem icon="bookOpen" onClick={() => act('open')}>
        Ouvrir
      </MenuItem>
      {!__RELEASE__ && (
        <MenuItem icon="spreads" onClick={() => act('preview')}>
          Voir le livre
        </MenuItem>
      )}
      <MenuItem icon="pencil" onClick={() => act('rename')}>
        Renommer…
      </MenuItem>
      <MenuItem icon="copy" onClick={() => act('duplicate')}>
        Dupliquer
      </MenuItem>
      <MenuItem icon="swap" disabled tip={RESHAPE_LATER} onClick={() => act('reshape')}>
        Dupliquer vers un autre format…
      </MenuItem>
      <MenuItem icon="download" onClick={() => act('save')}>
        Télécharger le projet (.mph)
      </MenuItem>
      <MenuItem icon="trash" danger onClick={() => act('delete')}>
        Supprimer…
      </MenuItem>
    </MenuSection>
  );
}

export function BookCard({ book, now, onAction }: BookCardProps) {
  const badge = publishBadge(book, now);
  const late = backupDue(book, now);
  const items = (close: () => void) => (
    <Items
      book={book}
      act={a => {
        close();
        onAction(a);
      }}
    />
  );
  return (
    <li className="mph-book">
      <ContextMenu label={book.title} items={items}>
        <Pressable className="mph-book-open" onClick={() => onAction('open')}>
          <span className={cls('mph-cover', `is-${book.shape}`)}>
            {book.url ? <img src={book.url} alt="" /> : <span className="mph-cover-title">{book.title}</span>}
          </span>
          <span className="mph-book-body">
            <b className="mph-book-title">{book.title}</b>
            <span className="mph-book-author">{book.author}</span>
            <span className="mph-book-meta">
              <Icon name={SHAPE_ICONS[book.shape]} size={14} /> {SHAPE_NAMES[book.shape]} · {pagesLabel(book)} ·{' '}
              {book.currentPageName}
            </span>
            <span className="mph-book-meta">Modifié {editedAgo(book.updatedAt, now)}</span>
            {(badge || late) && (
              <span className="mph-book-badges">
                {badge && (
                  <Badge tone={badge.tone} size="xs" icon={badge.icon}>
                    {badge.text}
                  </Badge>
                )}
                {late && (
                  <Badge tone="wait" size="xs" icon="download">
                    Pas de sauvegarde depuis {daysSince(book.backupAt ?? book.createdAt, now)} j
                  </Badge>
                )}
              </span>
            )}
          </span>
        </Pressable>
      </ContextMenu>
      <MenuButton
        label={book.title}
        className="mph-book-more"
        trigger={(open, toggle) => (
          <IconButton
            icon="more"
            size="sm"
            label={`Actions : ${book.title}`}
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            onClick={toggle}
          />
        )}
      >
        {items}
      </MenuButton>
    </li>
  );
}
