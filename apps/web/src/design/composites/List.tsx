// A list of rows (`.list`, `.list-row`): a player, a room, a score, an activity. `List` props: `as` (ul, ol),
// `variant` (the rows' form: `framed` by default, each row apart in its frame; `divided`, the rows in one framed block,
// separated by lines; `bare`, the rows apart without frame nor background, tinted only when mine or chosen: a
// ranking, a drawer's players), `className`. `ListRow` props: `media` (an avatar, a thumbnail, an icon, before),
// `title` (one line, cut with « … »), `help` (small, under the title, wrapped on as many lines as it needs, never
// cut), `aside` (at the end: a badge, a button), `selected` (the row chosen among the others, controlled by the
// parent: needs `onClick`), `current` (the row that is current: `aria-current`), `onClick` (the row becomes a button),
// `disabled`, `tooltip` (the row's `title`: why it is disabled), `className`.
// CSS custom properties, set on the feature's own class of the List (they reach every row) or of a row: --list-gap
// (between the rows apart, --space-3), --list-row-bg (--surface), --list-row-pad (--space-4 --space-5), --list-row-gap
// (between media, text and aside, --space-5), --list-row-min-height (none), --list-row-radius (a row apart's,
// --radius-md), --list-row-leading (the text's line height, 1.3), --list-row-weight (the title's, 700),
// --list-row-aside-gap (--space-3), --list-row-aside-color (--muted), --list-row-aside-text (--text-sm). Sheet: list.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

type ListVariant = 'framed' | 'divided' | 'bare';

export interface ListProps {
  as?: 'ul' | 'ol';
  variant?: ListVariant;
  className?: string;
  children: ReactNode;
}

export function List({ as: Tag = 'ul', variant = 'framed', className, children }: ListProps) {
  return <Tag className={cls('list', variant !== 'framed' && variant, className)}>{children}</Tag>;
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
