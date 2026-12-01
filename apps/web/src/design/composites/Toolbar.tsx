// A small bar of buttons grouped in a pill (`.toolbar`, role="toolbar"): its accessible name (`label`), Left and Right
// (Home, End) go from one button to the next (the buttons stay in the Tab order); `orientation="vertical"` is a column,
// Up and Down instead of Left and Right (`aria-orientation`). `tone`: `plain` (the theme's
// surface, a light border, the default) or `glass` (glass.css: the image viewer's zoom and rotation).
// Props: label, tone, orientation, className (placement), children (IconButtons). CSS: toolbar.css (no custom property).
import type { KeyboardEvent, ReactNode } from 'react';
import { cls } from '../cls';

export interface ToolbarProps {
  label: string;
  tone?: 'plain' | 'glass';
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

export const Toolbar = ({ label, tone = 'plain', orientation = 'horizontal', className, children }: ToolbarProps) => (
  <div
    className={cls('toolbar', tone === 'glass' && 'glass', orientation === 'vertical' && 'vertical', className)}
    role="toolbar"
    aria-label={label}
    aria-orientation={orientation}
    onKeyDown={e => arrows(e, orientation)}
  >
    {children}
  </div>
);
