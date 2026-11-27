// A list or a panel with nothing in it yet: what is missing, and how to get some. Props: `icon` (above the text),
// `children` (the help line), `action` (a Button that fills it), `className`. CSS custom properties: none.
// Sheet: state.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';
import { Note } from './Note';

export interface EmptyStateProps {
  icon?: IconName;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, children, action, className }: EmptyStateProps) {
  return (
    <div className={cls('empty-state', className)}>
      {icon && <Icon name={icon} />}
      <Note align="center">{children}</Note>
      {action}
    </div>
  );
}
