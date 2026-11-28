// A card centred in the stage (`.room-card`): a page instead of the game (no room, a server down, the first launch,
// an integration that doesn't answer). `tone` colours the title: `offline` and `unknown` red, `pending` amber,
// `accent` (the welcome page). Props: `title`, `tone`, `className`, children. CSS custom properties, set on the
// feature's own class: --page-card-width (440px), --page-card-gap (between its parts, --space-6). Sheet: page-card.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface PageCardProps {
  title?: ReactNode;
  tone?: 'offline' | 'unknown' | 'pending' | 'accent';
  className?: string;
  children?: ReactNode;
}

export function PageCard({ title, tone, className, children }: PageCardProps) {
  return (
    <div className={cls('room-card', tone, className)}>
      {title !== undefined && <h1>{title}</h1>}
      {children}
    </div>
  );
}
