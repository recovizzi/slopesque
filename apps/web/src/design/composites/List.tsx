// A list of rows (`.list`, `.list-row`): a player, a room, a score, an activity. `List` props: `as` (ul, ol),
// `divided` (rows in one framed block, separated by lines, instead of apart), `bare` (rows apart without a frame:
// rounded, transparent, tinted only when mine or chosen — a ranking, the players), `className`. `ListRow` props:
// `media` (an avatar, a thumbnail, an icon, before), `title` (one line, cut with « … »), `help` (small, under the
// title), `aside` (at the end: a badge, a button), `selected` (the row chosen among the others, controlled by the
// parent: needs `onClick`), `current` (the row that is current: `aria-current`), `onClick` (the row becomes a button),
// `disabled`, `className`.
// CSS custom properties, set on the feature's own class of the List (they reach every row) or of a row: --list-gap
// (between the rows apart, --space-3), --list-row-bg (--surface), --list-row-pad (--space-4 --space-5), --list-row-gap
// (between media, text and aside, --space-5), --list-row-min-height (none), --list-row-line (the text's line height,
// 1.3), --list-row-weight (the title's, 700), --list-row-aside-gap (--space-3), --list-row-aside-color (--muted),
// --list-row-aside-text (--text-sm). Sheet: list.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface ListProps {
  as?: 'ul' | 'ol';
  divided?: boolean;
  bare?: boolean;
  className?: string;
  children: ReactNode;
}

export function List({ as: Tag = 'ul', divided, bare, className, children }: ListProps) {
  return <Tag className={cls('list', divided && 'divided', bare && 'bare', className)}>{children}</Tag>;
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
  className?: string;
}

export function ListRow({ media, title, help, aside, selected, current, onClick, disabled, className }: ListRowProps) {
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
        <button className="list-row-body" type="button" onClick={onClick} disabled={disabled} aria-pressed={!!selected}>
          {body}
        </button>
      ) : (
        <div className="list-row-body">{body}</div>
      )}
    </li>
  );
}
