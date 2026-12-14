// The three formats as tiles at their ratio (« Nouveau livre », « Dupliquer vers un autre format »): each one its icon,
// its name and its size; the book's own format, when given, marked current and not to be chosen.
import type { BookShape } from '@slopesque/book';
import { Choice, Icon } from '../../../design';
import { SHAPE_ICONS } from './BookCard';
import { SHAPE_NAMES, SHAPES, sizeOf } from './model';

export interface FormatTilesProps {
  value: BookShape | null;
  onChange: (shape: BookShape) => void;
  /** The book's own format (a duplicate goes to another one). */
  current?: BookShape;
}

export function FormatTiles({ value, onChange, current }: FormatTilesProps) {
  return (
    <div className="mph-new-formats" role="group" aria-label="Format">
      {SHAPES.map(s => (
        <Choice
          key={s}
          layout="tile"
          selected={value === s}
          current={current === s}
          disabled={current === s}
          onClick={() => onChange(s)}
          media={<Icon name={SHAPE_ICONS[s]} size={36} />}
          title={SHAPE_NAMES[s]}
          help={current === s ? 'Format actuel' : sizeOf(s)}
        />
      ))}
    </div>
  );
}
