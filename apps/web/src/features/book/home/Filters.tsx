// The home's « Filtres » (openspec add-book-app, « Accueil »): the format, the state of the online copy, the order —
// each a choice in a menu; and the active filters under the tools, each a chip with its ✕, « Tout effacer ».
import {
  Button,
  Chip,
  IconButton,
  MenuButton,
  MenuSection,
  Segmented,
  Stack,
  type SegmentedOption,
} from '../../../design';
import {
  filterChips,
  NO_FILTERS,
  SHAPE_NAMES,
  SHAPES,
  SORT_NAMES,
  STATE_NAMES,
  type HomeFilters,
  type ShapeFilter,
  type SortBy,
  type StateFilter,
} from './model';

const SHAPE_OPTIONS: SegmentedOption<ShapeFilter>[] = [
  { value: 'all', label: 'Tous' },
  ...SHAPES.map(s => ({ value: s, label: SHAPE_NAMES[s] })),
];
const STATE_OPTIONS: SegmentedOption<StateFilter>[] = [
  { value: 'all', label: 'Tous' },
  ...(['draft', 'published', 'published-dirty', 'expired'] as const).map(s => ({ value: s, label: STATE_NAMES[s] })),
];
const SORT_OPTIONS: SegmentedOption<SortBy>[] = (['edited', 'title', 'created'] as const).map(s => ({
  value: s,
  label: SORT_NAMES[s],
}));

export interface FiltersProps {
  value: HomeFilters;
  onChange: (f: HomeFilters) => void;
  /** The word « Filtres » next to its icon. */
  wide: boolean;
}

export function FiltersMenu({ value, onChange, wide }: FiltersProps) {
  const active = filterChips(value).length > 0;
  return (
    <MenuButton
      label="Filtres"
      className="mph-filters"
      trigger={(open, toggle) =>
        wide ? (
          <Button
            variant="ghost"
            icon="filter"
            aria-haspopup="menu"
            aria-expanded={open}
            aria-pressed={active}
            onClick={toggle}
          >
            Filtres
          </Button>
        ) : (
          <IconButton
            icon="filter"
            label="Filtres"
            tip
            aria-haspopup="menu"
            aria-expanded={open}
            pressed={active}
            onClick={toggle}
          />
        )
      }
    >
      {() => (
        <>
          <MenuSection title="Format">
            <Segmented
              menu
              wrap
              label="Format"
              value={value.shape}
              onChange={shape => onChange({ ...value, shape })}
              options={SHAPE_OPTIONS}
            />
          </MenuSection>
          <MenuSection title="État">
            <Segmented
              menu
              wrap
              label="État"
              value={value.state}
              onChange={state => onChange({ ...value, state })}
              options={STATE_OPTIONS}
            />
          </MenuSection>
          <MenuSection title="Trier par">
            <Segmented
              menu
              wrap
              label="Trier par"
              value={value.sort}
              onChange={sort => onChange({ ...value, sort })}
              options={SORT_OPTIONS}
            />
          </MenuSection>
        </>
      )}
    </MenuButton>
  );
}

/** The active filters, each with its ✕; nothing when none is. */
export function FilterChips({ value, onChange }: Omit<FiltersProps, 'wide'>) {
  const chips = filterChips(value);
  if (!chips.length) return null;
  return (
    <Stack as="ul" dir="row" wrap gap={3} align="center" aria-label="Filtres actifs">
      {chips.map(c => (
        <Chip key={c.key}>
          {c.label}
          <IconButton
            icon="close"
            size="sm"
            label={`Retirer le filtre ${c.label}`}
            onClick={() => onChange({ ...value, [c.key]: 'all' })}
          />
        </Chip>
      ))}
      <li>
        <Button variant="ghost" size="xs" onClick={() => onChange({ ...value, shape: 'all', state: 'all' })}>
          Tout effacer
        </Button>
      </li>
    </Stack>
  );
}

export const isFiltered = (f: HomeFilters) => f.shape !== NO_FILTERS.shape || f.state !== NO_FILTERS.state;
