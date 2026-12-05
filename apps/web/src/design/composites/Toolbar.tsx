// A small bar of buttons grouped in a pill (`.toolbar`, role="toolbar"): its accessible name (`label`), Left and Right
// (Home, End) go from one button to the next (the buttons stay in the Tab order); `orientation="vertical"` is a column,
// Up and Down instead of Left and Right (`aria-orientation`). `tone`: `plain` (the theme's
// surface, a light border, the default) or `glass` (glass.css: the image viewer's zoom and rotation). `size="lg"`: the
// overlay's height (--control-overlay, 36 px: Dessin's editor), a pill, its buttons round — in a row, the bar is 36 px
// high; in a column, each button is. `glide`: its buttons are one choice — the pressed one (`pressed`) is shown by the
// accent round that glides from the old one to the new one (glide.tsx; it jumps under « réduire les animations »).
// Props: label, tone, size, orientation, glide, className (placement), children (IconButtons). CSS: toolbar.css; its
// custom property --toolbar-item (at size lg: its buttons' size; 30 px in a row, --control-overlay in a column).
import type { KeyboardEvent, ReactNode } from 'react';
import { cls } from '../cls';
import { GlideMark, useGlide } from './glide';

export interface ToolbarProps {
  label: string;
  tone?: 'plain' | 'glass';
  /** `lg`: the overlay's control height (36 px), a pill of round buttons. */
  size?: 'md' | 'lg';
  /** One choice: the pressed button under the gliding accent round. */
  glide?: boolean;
  /** The buttons in a row (←, →) or a column (↑, ↓). */
  orientation?: 'horizontal' | 'vertical';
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
  if (!step) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  items[step(at, items.length)].focus();
}

export function Toolbar({
  label,
  tone = 'plain',
  size = 'md',
  orientation = 'horizontal',
  glide = false,
  className,
  children,
}: ToolbarProps) {
  const mark = useGlide(glide);
  return (
    <div
      className={cls(
        'toolbar',
        tone === 'glass' && 'glass',
        size === 'lg' && 'lg',
        orientation === 'vertical' && 'vertical',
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
