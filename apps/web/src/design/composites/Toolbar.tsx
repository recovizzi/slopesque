// A small bar of buttons grouped in a pill (`.toolbar`, role="toolbar"): its accessible name (`label`), Left and Right
// (Home, End) go from one button to the next (the buttons stay in the Tab order); `orientation="vertical"` is a column,
// Up and Down instead of Left and Right (`aria-orientation`). `tone`: `plain` (the theme's
// surface, a light border, the default) or `glass` (glass.css: the image viewer's zoom and rotation). `size="lg"`: the
// overlay's height (--control-overlay, 36 px: Dessin's editor), a pill, its buttons round — in a row, the bar is 36 px
// high; in a column, each button is. `glide`: its buttons are one choice — the pressed one (`pressed`) is shown by the
// accent round that glides from the old one to the new one (glide.tsx; it jumps under « réduire les animations »).
// `wrap`, in a column: held to the height of the element it is in (measured, followed as it resizes: toolbar-rows.ts),
// its buttons that do not fit go on in a next column (the text editor's bar in a low panel: every tool in reach). The
// arrows leave a key already taken (a menu's, a field's in it) alone.
// Props: label, tone, size, orientation, wrap, glide, className (placement), children (IconButtons). CSS: toolbar.css;
// its custom property --toolbar-item (at size lg: its buttons' size; 30 px in a row, --control-overlay in a column).
import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { GlideMark, useGlide } from './glide';
import { toolbarRows } from './toolbar-rows';

export interface ToolbarProps {
  label: string;
  tone?: 'plain' | 'glass';
  /** `lg`: the overlay's control height (36 px), a pill of round buttons. */
  size?: 'md' | 'lg';
  /** One choice: the pressed button under the gliding accent round. */
  glide?: boolean;
  /** The buttons in a row (←, →) or a column (↑, ↓). */
  orientation?: 'horizontal' | 'vertical';
  /** A column held to its owner's height, going on in a next column. */
  wrap?: boolean;
  className?: string;
  children: ReactNode;
}

type Move = (i: number, n: number) => number;
const next: Move = (i, n) => (i + 1) % n;
const previous: Move = (i, n) => (i - 1 + n) % n;
const STEP: Record<'horizontal' | 'vertical', Record<string, Move>> = {
  horizontal: { ArrowRight: next, ArrowLeft: previous },
  vertical: { ArrowDown: next, ArrowUp: previous },
};
const ENDS: Record<string, Move> = { Home: () => 0, End: (_, n) => n - 1 };

function arrows(e: KeyboardEvent<HTMLDivElement>, orientation: 'horizontal' | 'vertical') {
  const step = STEP[orientation][e.key] ?? ENDS[e.key];
  if (!step || e.defaultPrevented) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  items[step(at, items.length)].focus();
}

/** The rows of a column that wraps, measured: its owner's height, its buttons, its gap, padding and border. */
function rowsOf(bar: HTMLElement, room: HTMLElement): number {
  const px = (v: string) => parseFloat(v) || 0;
  const items = [...bar.children].filter(c => getComputedStyle(c).display !== 'none') as HTMLElement[];
  const own = getComputedStyle(bar),
    around = getComputedStyle(room);
  return toolbarRows({
    room: room.clientHeight - px(around.paddingTop) - px(around.paddingBottom),
    item: Math.max(0, ...items.map(i => i.offsetHeight)),
    gap: px(own.rowGap),
    chrome: px(own.paddingTop) + px(own.paddingBottom) + px(own.borderTopWidth) + px(own.borderBottomWidth),
    count: items.length,
  });
}

export function Toolbar({
  label,
  tone = 'plain',
  size = 'md',
  orientation = 'horizontal',
  wrap = false,
  glide = false,
  className,
  children,
}: ToolbarProps) {
  const mark = useGlide(glide);
  const ref = useRef<HTMLDivElement>(null);
  const wraps = wrap && orientation === 'vertical';
  // its rows, after every render (its buttons may have changed) and as its owner resizes
  useLayoutEffect(() => {
    const bar = ref.current,
      room = bar?.parentElement;
    if (!wraps || !bar || !room) return;
    const place = () => bar.style.setProperty('--toolbar-rows', String(rowsOf(bar, room)));
    place();
    if (typeof ResizeObserver !== 'function') return;
    const ro = new ResizeObserver(place);
    ro.observe(room);
    return () => ro.disconnect();
  });
  return (
    <div
      ref={ref}
      className={cls(
        'toolbar',
        tone === 'glass' && 'glass',
        size === 'lg' && 'lg',
        orientation === 'vertical' && 'vertical',
        wraps && 'wrap',
        glide && 'has-glide',
        className,
      )}
      role="toolbar"
      aria-label={label}
      aria-orientation={orientation}
      onKeyDown={e => arrows(e, orientation)}
    >
      {glide && <GlideMark mark={mark} />}
      {children}
    </div>
  );
}
