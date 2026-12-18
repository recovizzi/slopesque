// A drop-down list whose options are free content (openspec add-decks-app, « Liste déroulante riche »): the cards of
// a set, a card's back. The button (`.rich-select`, `aria-haspopup="listbox"`) shows `face` (what is chosen) and a
// chevron; its accessible name « <label> : <chosen option's label> ». Opened (a click, ↓ or ↑), a Floating under it
// (in <body>; as wide as the button, up to 300 px if `wide`; its height its options', at most the room left below
// the button — 240 to 440 px —, above it when there is no room) holds the list (`role="listbox"`, a ScrollArea) of
// the options (`role="option"`, `aria-selected`, named by their `label`; the chosen one `.is-on`, with a check in its
// top-right corner). Each option's `node` is rendered directly inside the option's element (a Marquee there runs
// while the option is hovered). Keyboard: the arrows move the active option (roving focus; in a grid, ← → by one,
// ↑ ↓ by a row), Home and End to the first and last, Enter or Space chooses and closes, Escape closes and gives the
// focus back to the button, Tab closes; a click on an option chooses and closes, a click outside closes.
// `disabled`: read only (still focusable, `aria-disabled`; not opened, no chevron). Options may come in groups (an
// option's `group`): the options of a group follow each other, the group's name (`.rich-select-group`) above its first
// one — a heading the arrows pass over, across the whole row of a grid.
//   label, value, options ({ id, label, node, group? }), onChange(id), face, disabled
//   columns    options in a grid of N columns (1: a column)
//   wide       the window may be wider than the button (up to 300 px)
//   className  on the button
// Sheet: rich-select.css; its custom properties --rich-select-pad (the button's padding), --rich-select-option-pad (an
// option's), --rich-select-gap (between the options).
import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cls, cssVars } from '../cls';
import { Icon } from '../primitives/Icon';
import { Floating } from './Floating';
import { ScrollArea } from './ScrollArea';

export interface RichOption<T extends string> {
  id: T;
  /** Its accessible name. */
  label: string;
  node: ReactNode;
  /** The name of its group, shown above the group's first option. */
  group?: string;
}
export interface RichSelectProps<T extends string> {
  /** The list's name. */
  label: string;
  value: T;
  options: RichOption<T>[];
  onChange: (id: T) => void;
  /** What the closed button shows. */
  face: ReactNode;
  disabled?: boolean;
  /** A grid of options (1: a column). */
  columns?: number;
  /** The window may be wider than the button (up to 300 px). */
  wide?: boolean;
  className?: string;
}

const WIDE = 300;
const MIN_H = 240,
  MAX_H = 440,
  BELOW = 12; // kept free under the window

/** The index a key moves the active option to, in a list of `n` options in `columns` columns, or null. */
export function richStep(key: string, from: number, n: number, columns: number): number | null {
  const by: Record<string, number> =
    columns > 1
      ? { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns }
      : { ArrowDown: 1, ArrowUp: -1 };
  if (key === 'Home') return 0;
  if (key === 'End') return n - 1;
  if (!(key in by)) return null;
  return Math.min(n - 1, Math.max(0, from + by[key]!));
}

export function RichSelect<T extends string>({
  label,
  value,
  options,
  onChange,
  face,
  disabled,
  columns = 1,
  wide,
  className,
}: RichSelectProps<T>) {
  const [btn, setBtn] = useState<HTMLButtonElement | null>(null);
  /** Open: the window's largest height; closed: null. */
  const [room, setRoom] = useState<number | null>(null);
  const chosen = options.find(o => o.id === value);
  const open = () => {
    if (disabled || !btn) return;
    setRoom(Math.max(MIN_H, Math.min(MAX_H, innerHeight - btn.getBoundingClientRect().bottom - BELOW)));
  };
  const close = (focus: boolean) => {
    setRoom(null);
    if (focus) btn?.focus();
  };
  const key = (e: KeyboardEvent) => {
    if (room === null && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      open();
    }
  };
  return (
    <>
      <button
        ref={setBtn}
        type="button"
        className={cls('rich-select', room !== null && 'is-open', className)}
        aria-haspopup="listbox"
        aria-expanded={room !== null}
        aria-label={`${label} : ${chosen?.label ?? ''}`}
        aria-disabled={disabled || undefined}
        onClick={() => (room === null ? open() : close(false))}
        onKeyDown={key}
      >
        <span className="rich-select-face">{face}</span>
        {!disabled && <Icon name="chevronDown" />}
      </button>
      {room !== null && btn && (
        <Floating
          anchor={btn}
          onClose={() => close(false)}
          under
          portal
          fit
          maxW={wide ? Math.max(WIDE, btn.offsetWidth) : btn.offsetWidth}
          maxH={room}
          surface
          className="rich-select-pop"
        >
          <Options
            label={label}
            value={value}
            options={options}
            columns={columns}
            choose={id => {
              onChange(id);
              close(true);
            }}
            leave={() => close(true)}
          />
        </Floating>
      )}
    </>
  );
}

function Options<T extends string>({
  label,
  value,
  options,
  columns,
  choose,
  leave,
}: {
  label: string;
  value: T;
  options: RichOption<T>[];
  columns: number;
  choose: (id: T) => void;
  leave: () => void;
}) {
  const [active, setActive] = useState(() =>
    Math.max(
      0,
      options.findIndex(o => o.id === value),
    ),
  );
  const list = useRef<HTMLElement>(null);
  const focus = (i: number) => list.current?.querySelectorAll<HTMLElement>('[role="option"]')[i]?.focus();
  const focusActive = useEffectEvent(() => focus(active));
  useEffect(() => focusActive(), []); // the chosen option, as it opens
  const key = (e: KeyboardEvent<HTMLElement>) => {
    const to = richStep(e.key, active, options.length, columns);
    if (to !== null) {
      e.preventDefault();
      setActive(to);
      focus(to);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      const o = options[active];
      if (o) choose(o.id);
    } else if (e.key === 'Escape')
      leave(); // before the Floating closes it: the focus back on the button
    else if (e.key === 'Tab') leave(); // the button focused, the Tab goes on from it
  };
  return (
    <ScrollArea
      ref={list}
      className="rich-select-scroll"
      viewClassName={cls('rich-select-list', columns > 1 && 'grid')}
      role="listbox"
      aria-label={label}
      style={columns > 1 ? cssVars({ 'rich-select-columns': columns }) : undefined}
      onKeyDown={key}
    >
      {options.map((o, i) => {
        const on = o.id === value;
        const head = o.group && o.group !== options[i - 1]?.group;
        return [
          head && (
            <div key={`group:${o.group}`} className="rich-select-group" aria-hidden="true">
              {o.group}
            </div>
          ),
          <div
            key={o.id}
            role="option"
            aria-selected={on}
            aria-label={o.label}
            tabIndex={i === active ? 0 : -1}
            className={cls('rich-select-option', on && 'is-on')}
            onClick={() => choose(o.id)}
            onFocus={() => setActive(i)}
          >
            {o.node}
            {on && <Icon name="check" className="rich-select-check" />}
          </div>,
        ];
      })}
    </ScrollArea>
  );
}
