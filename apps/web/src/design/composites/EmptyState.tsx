// A list or a panel with nothing in it yet: what is missing, and how to get some. Props: `icon` (above the text),
// `children` (the help line), `action` (a Button that fills it), `framed` (a dashed frame around it, its text at the
// size around it: an area of a stage still empty — « Le sondage arrive… », a wheel without propositions),
// `className` (placement: `margin: auto` centres it in its area). CSS custom properties: none. Sheet: state.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';
import { Note } from './Note';

export interface EmptyStateProps {
  icon?: IconName;
  children: ReactNode;
  action?: ReactNode;
  framed?: boolean;
  className?: string;
}

export function EmptyState({ icon, children, action, framed, className }: EmptyStateProps) {
  return (
    <div className={cls('empty-state', framed && 'framed', className)}>
      {icon && <Icon name={icon} />}
      <Note align="center" size={framed ? 'inherit' : 'sm'}>
        {children}
      </Note>
      {action}
    </div>
  );
}
