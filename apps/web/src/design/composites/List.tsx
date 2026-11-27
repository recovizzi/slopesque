// A list of rows (`.list`, `.list-row`): a player, a room, a score, an activity. `List` props: `as` (ul, ol),
// `divided` (rows in one framed block, separated by lines, instead of apart), `plain` (rows without frame nor
// background, closer together: a drawer's players), `className`. `ListRow` props: `media` (an avatar, a thumbnail, an
// icon, before), `title`, `help` (small, under the title), `aside` (at the end: a badge, a button), `selected` (the row
// chosen among the others, controlled by the parent: needs `onClick`), `current` (the row that is current:
// `aria-current`), `onClick` (the row becomes a button), `disabled`, `tooltip` (the row's `title`: why it is disabled),
// `className`.
// CSS custom properties (list.css; set on the list's own class, they reach its rows): --list-gap (between the rows),
// --list-row-pad (a row's padding), --list-row-gap (between its parts), --list-row-radius, --list-row-weight (the
// title's weight). Sheet: list.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface ListProps {
  as?: 'ul' | 'ol';
  divided?: boolean;
  plain?: boolean;
  className?: string;
  children: ReactNode;
}

export function List({ as: Tag = 'ul', divided, plain, className, children }: ListProps) {
  return <Tag className={cls('list', divided && 'divided', plain && 'plain', className)}>{children}</Tag>;
}

export interface ListRowProps {
  media?: ReactNode;
  title: ReactNode;
  help?: ReactNode;
  aside?: ReactNode;
  selected?: boolean;
  current?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  tooltip?: string;
  className?: string;
}

export function ListRow(p: ListRowProps) {
  const { media, title, help, aside, selected, current, onClick, disabled, tooltip, className } = p;
  const body = (
    <>
      {media !== undefined && <span className="list-row-media">{media}</span>}
      <span className="list-row-text">
        <b>{title}</b>
        {help !== undefined && <small>{help}</small>}
      </span>
      {aside !== undefined && <span className="list-row-aside">{aside}</span>}
    </>
  );
  return (
    <li className={cls('list-row', selected && 'is-selected', className)} aria-current={current ? 'true' : undefined}>
      {onClick ? (
        <button
          className="list-row-body"
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-pressed={!!selected}
          title={tooltip}
        >
          {body}
        </button>
      ) : (
        <div className="list-row-body" title={tooltip}>
          {body}
        </div>
      )}
    </li>
  );
}
