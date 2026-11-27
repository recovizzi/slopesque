// A big choice among a few (`.choice`): its name in bold, what it does in small (change of code, what to make of a
// file, an activity). Props: `title`, `help`, `media` (a drawing or an icon, before the text in a row, above it in a
// tile), `layout` (`row`, or `tile`: centred, for a grid of activities or applications), `selected` (the one chosen
// among the others, controlled by the parent: `aria-pressed`), `current` (the one in use: `aria-current`, its border
// in the accent), `onClick`, `disabled`, `children` (after the text: a Badge set in a corner by the feature's class),
// `className` (placement, e2e).
// CSS custom properties, set on the feature's own class: --choice-pad (--space-4 --space-5), --choice-radius
// (--radius-md), --choice-gap (between the media and the text: --space-5 in a row, --space-4 in a tile),
// --choice-text-gap (between the title and the help, --space-1), --choice-help-text (--text-xs), --choice-hover-bg
// (a row's background under the pointer: --surface; a tile's is --accent-soft). Sheet: choice.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface ChoiceProps {
  title: ReactNode;
  help?: ReactNode;
  media?: ReactNode;
  layout?: 'row' | 'tile';
  selected?: boolean;
  current?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children?: ReactNode;
  className?: string;
}

export function Choice(props: ChoiceProps) {
  const { title, help, media, layout = 'row', selected, current, onClick, disabled, children, className } = props;
  const text = (
    <>
      <b>{title}</b>
      {help && <small>{help}</small>}
    </>
  );
  return (
    <button
      className={cls('choice', layout === 'tile' && 'tile', media !== undefined && 'with-media', className)}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected === undefined ? undefined : selected}
      aria-current={current ? 'true' : undefined}
    >
      {media === undefined ? (
        text
      ) : (
        <>
          <span className="choice-media">{media}</span>
          <span className="choice-text">{text}</span>
        </>
      )}
      {children}
    </button>
  );
}
