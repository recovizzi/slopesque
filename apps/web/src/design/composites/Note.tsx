// A line of small text: help (`.note`, muted), `alert` (red frame, said at once: role="alert"), `pending` (something
// applied later, in the accent), `ok` (a success, in green), `danger` (a warning about a risky action, in red).
// `align="center"` centres the text (the help line under an action, an empty list). CSS custom properties: none.
import type { ReactNode } from 'react';
import { cls } from '../cls';

export type NoteTone = 'note' | 'alert' | 'pending' | 'ok' | 'danger';
export interface NoteProps {
  tone?: NoteTone;
  as?: 'p' | 'span' | 'div';
  align?: 'start' | 'center';
  className?: string;
  children: ReactNode;
}

const TONE: Record<NoteTone, string> = {
  note: 'note',
  alert: 'alert',
  pending: 'note pending',
  ok: 'note ok-note',
  danger: 'note danger-note',
};

export function Note({ tone = 'note', as: Tag = 'p', align = 'start', className, children }: NoteProps) {
  return (
    <Tag
      className={cls(TONE[tone], align === 'center' && 'align-center', className)}
      role={tone === 'alert' ? 'alert' : undefined}
    >
      {children}
    </Tag>
  );
}
