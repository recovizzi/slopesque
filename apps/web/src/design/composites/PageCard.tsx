// A card centred in the stage (`.room-card`): a page instead of the game (no room, a server down, the first launch,
// an integration that doesn't answer). `tone` colours the title: `offline` and `unknown` red, `pending` amber.
// Props: `title`, `tone`, `className`, children. `Card` is its former name, kept. Its sheet: page-card.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export interface PageCardProps {
  title?: ReactNode;
  tone?: 'offline' | 'unknown' | 'pending';
  className?: string;
  children?: ReactNode;
}
/** The former name of `PageCardProps`. */
export type CardProps = PageCardProps;

export function PageCard({ title, tone, className, children }: PageCardProps) {
  return (
    <div className={cls('room-card', tone, className)}>
      {title !== undefined && <h1>{title}</h1>}
      {children}
    </div>
  );
}

/** The former name of `PageCard`: its users do not change. */
export const Card = PageCard;
