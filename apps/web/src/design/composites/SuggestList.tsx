// The suggestions above a field while typing (`:co`, `/`, `@`): a listbox fixed above the field, as wide as it (320 px
// at most), one option chosen with ↑ ↓ (the owner moves it: `useSuggestList`), taken by a click that leaves the focus
// in the field. `useSuggestList()` holds what is shown: `show(items, field)` (the same list as before keeps its
// choice; an empty one hides), `hide`, `move(±1)`, `current`, `isOpen`. `SuggestList` props: `list`, `onChoose`,
// `renderItem` (the content of an option), `className`. Sheet: suggest-list.css.
import { useState, type CSSProperties, type ReactNode } from 'react';
import { cls } from '../cls';

const MAX_WIDTH = 320;

interface Shown<T> {
  items: T[];
  index: number;
  style: CSSProperties;
}

export function useSuggestList<T extends { code: string }>() {
  const [shown, setShown] = useState<Shown<T> | null>(null);
  return {
    shown,
    isOpen: shown !== null,
    current: shown ? shown.items[shown.index] : undefined,
    /** Above `field`; the same list as before keeps its choice. */
    show(items: T[], field: HTMLElement) {
      if (!items.length) return setShown(null);
      const r = field.getBoundingClientRect();
      const style = { left: r.left, width: Math.min(r.width, MAX_WIDTH), bottom: innerHeight - r.top + 4 };
      setShown(old => ({
        items,
        index: old && old.items.map(i => i.code).join() === items.map(i => i.code).join() ? old.index : 0,
        style,
      }));
    },
    hide: () => setShown(null),
    move: (d: number) =>
      setShown(old => old && { ...old, index: (old.index + d + old.items.length) % old.items.length }),
  };
}
export type SuggestListState<T extends { code: string }> = ReturnType<typeof useSuggestList<T>>;

export interface SuggestListProps<T extends { code: string }> {
  list: SuggestListState<T>;
  onChoose: (item: T) => void;
  renderItem: (item: T) => ReactNode;
  className?: string;
}

export function SuggestList<T extends { code: string }>({
  list,
  onChoose,
  renderItem,
  className,
}: SuggestListProps<T>) {
  const s = list.shown;
  return (
    <ul className={cls('suggest-list', className)} role="listbox" hidden={!s} style={s?.style}>
      {s?.items.map((it, i) => (
        <li
          key={`${i}:${it.code}`}
          role="option"
          className={cls(i === s.index && 'on')}
          aria-selected={i === s.index}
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
