// A big choice among a few (`.choice`): its name in bold, what it does in small (change of code, what to make of a
// file, an activity). Props: `title`, `help`, `media` (a drawing or an icon, before the text in a row, above it in a
// tile), `layout` (`row`, or `tile`: centred, for a grid of activities or applications), `selected` (the one chosen
// among the others, controlled by the parent: `aria-pressed`), `onClick`, `disabled`.
// CSS custom properties: none. Sheet: choice.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface ChoiceProps {
  title: ReactNode;
  help?: ReactNode;
  media?: ReactNode;
  layout?: 'row' | 'tile';
  selected?: boolean;
  onClick: () => void;
  disabled?: boolean;
}

export function Choice({ title, help, media, layout = 'row', selected, onClick, disabled }: ChoiceProps) {
  const text = (
    <>
      <b>{title}</b>
      {help && <small>{help}</small>}
    </>
  );
  return (
    <button
      className={cls('choice', layout === 'tile' && 'tile', media !== undefined && 'with-media')}
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected === undefined ? undefined : selected}
    >
      {media === undefined ? (
        text
      ) : (
        <>
          <span className="choice-media">{media}</span>
          <span className="choice-text">{text}</span>
        </>
      )}
    </button>
  );
}
