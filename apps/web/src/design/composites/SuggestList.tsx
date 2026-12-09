// The suggestions of a field while typing (`:co`, `/`, `@`, the Navigateur's bookmarks): a listbox of options, the one
// chosen marked (its owner moves it with the keys), taken by a click that leaves the focus in the field. What it shows
// is plain data, `shown: { items, index, style } | null` (null: hidden; `index` -1: none chosen), whoever computes it.
// By default the library's floating surface fixed over a field (placed by `style`; `useSuggestList()` holds such a
// list for a field: `show(items, field)` above it — the same list as before keeps its choice, an empty one hides —,
// `hide`, `move(±1)`, `current`, `isOpen`); `surface={false}`: the owner's class draws it (a dropdown under its field).
// `id` ties it to its field: the list is `${id}-list`, option i `${id}-${i}` (the field's `aria-controls` and
// `aria-activedescendant`). Props: `shown`, `onChoose`, `renderItem` (an option's content), `keyOf`, `className`,
// `optionClassName`, `id`, `label`, `surface`. Sheet: suggest-list.css.
import { useCallback, useState, type CSSProperties, type ReactNode } from 'react';
import { cls } from '../cls';

const MAX_WIDTH = 320;

export interface SuggestShown<T> {
  items: readonly T[];
  /** The option chosen; -1: none. */
  index: number;
  style?: CSSProperties;
}

export function useSuggestList<T extends { code: string }>() {
  const [shown, setShown] = useState<SuggestShown<T> | null>(null);
  // stable for the life of the component, whatever compiles it: an effect may depend on `show` and call it
  const show = useCallback((items: T[], field: HTMLElement) => {
    if (!items.length) return setShown(null);
    const r = field.getBoundingClientRect();
    const style = { left: r.left, width: Math.min(r.width, MAX_WIDTH), bottom: innerHeight - r.top + 4 };
    setShown(old => ({
      items,
      index: old && old.items.map(i => i.code).join() === items.map(i => i.code).join() ? old.index : 0,
      style,
    }));
  }, []);
  const hide = useCallback(() => setShown(null), []);
  const move = useCallback(
    (d: number) => setShown(old => old && { ...old, index: (old.index + d + old.items.length) % old.items.length }),
    [],
  );
  return {
    shown,
    isOpen: shown !== null,
    current: shown ? shown.items[shown.index] : undefined,
    /** Above `field`; the same list as before keeps its choice. */
    show,
    hide,
    move,
  };
}
export type SuggestListState<T extends { code: string }> = ReturnType<typeof useSuggestList<T>>;

export interface SuggestListProps<T> {
  shown: SuggestShown<T> | null;
  onChoose: (item: T) => void;
  renderItem: (item: T) => ReactNode;
  /** An option's key among the others (default: its place). */
  keyOf?: (item: T, index: number) => string;
  className?: string;
  optionClassName?: string;
  /** Ties the list to its field: the list `${id}-list`, option i `${id}-${i}`. */
  id?: string;
  /** The list's accessible name. */
  label?: string;
  /** false: no floating surface of the library, the owner's class draws the list. */
  surface?: boolean;
}

export function SuggestList<T>({
  shown,
  onChoose,
  renderItem,
  keyOf = (_, i) => String(i),
  className,
  optionClassName,
  id,
  label,
  surface = true,
}: SuggestListProps<T>) {
  return (
    <ul
      className={cls(surface && 'suggest-list', className)}
      id={id && `${id}-list`}
      role="listbox"
      aria-label={label}
      hidden={!shown}
      style={shown?.style}
    >
      {shown?.items.map((it, i) => (
        <li
          key={keyOf(it, i)}
          id={id && `${id}-${i}`}
          role="option"
          className={cls(optionClassName, i === shown.index && 'on')}
          aria-selected={i === shown.index}
          onMouseDown={e => {
            e.preventDefault(); // keeps the focus in the field
            onChoose(it);
          }}
        >
          {renderItem(it)}
        </li>
      ))}
    </ul>
  );
}
