// « Nouveau livre »'s cover (openspec add-book-app, « Nouveau livre »): blank, at its format's ratio, its safe zone
// drawn (in % of its sides) — a board, or a soft sheet without overhang —, its title and author on it.
import { SAFE_MM, TRIM_MM, type BookShape, type MarginProfile } from '@slopesque/book';
import { cls, cssVars } from '../../../design';
import { trimRatio } from './model';

export interface CoverSheetProps {
  shape: BookShape;
  margins: MarginProfile;
  soft: boolean;
  title: string;
  author: string;
}

export function CoverSheet({ shape, margins, soft, title, author }: CoverSheetProps) {
  const trim = TRIM_MM[shape],
    safe = SAFE_MM[margins];
  return (
    <span
      className={cls('mph-new-sheet', `is-${shape}`, soft && 'is-soft')}
      style={cssVars(
        {
          'mph-safe-x': `${(safe.outer / trim.w) * 100}%`,
          'mph-safe-y': `${(safe.outer / trim.h) * 100}%`,
        },
        { aspectRatio: trimRatio(shape) },
      )}
    >
      <span className="mph-new-safe" />
      <b>{title || 'Sans titre'}</b>
      <span>{author}</span>
    </span>
  );
}
