// A small bar of buttons grouped in a pill (`.toolbar`, role="toolbar"): its accessible name (`label`), Left and Right
// (Home, End) go from one button to the next (the buttons stay in the Tab order). `tone`: `plain` (the theme's
// surface, a light border, the default) or `glass` (glass.css: the image viewer's zoom and rotation).
// Props: label, tone, className (placement), children (IconButtons). CSS: toolbar.css (no custom property).
import type { KeyboardEvent, ReactNode } from 'react';
import { cls } from '../cls';

export interface ToolbarProps {
  label: string;
  tone?: 'plain' | 'glass';
  className?: string;
  children: ReactNode;
}

const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowRight: (i, n) => (i + 1) % n,
  ArrowLeft: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_, n) => n - 1,
};

function arrows(e: KeyboardEvent<HTMLDivElement>) {
  const step = STEP[e.key];
  if (!step) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled)')];
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (at < 0) return;
  e.preventDefault();
  items[step(at, items.length)].focus();
}

export const Toolbar = ({ label, tone = 'plain', className, children }: ToolbarProps) => (
  <div
    className={cls('toolbar', tone === 'glass' && 'glass', className)}
    role="toolbar"
    aria-label={label}
    aria-orientation="horizontal"
    onKeyDown={arrows}
  >
    {children}
  </div>
);
