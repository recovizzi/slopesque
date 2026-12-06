// The list's bar (openspec: add-proposals-app, « Liste des propositions »): the choice of order, « Par date » (at each
// opening) or « Par couronnes », and the count of the propositions held.
import { Segmented } from '../../design';
import type { Sort } from './list';
import { countLabel } from './model';

interface Props {
  sort: Sort;
  onSort: (sort: Sort) => void;
  count: number;
  /** Older ones wait: the count is a floor. */
  more: boolean;
}

export function Bar({ sort, onSort, count, more }: Props) {
  return (
    <div className="proposal-bar">
      <Segmented
        size="xs"
        label="Ordre des propositions"
        value={sort}
        onChange={onSort}
        options={[
          { value: 'date', label: 'Par date' },
          { value: 'crowns', label: 'Par couronnes' },
        ]}
      />
      <span className="proposal-count">{countLabel(count, more)}</span>
    </div>
  );
}
