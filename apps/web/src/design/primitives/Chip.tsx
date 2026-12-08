// A player's pill (`.chip`, in `.chips`): dashed while waiting, `done` (✓) in the player's colour.
import type { ReactNode } from 'react';
import { cls, cssVars } from '../cls';
import { Dot } from './Dot';

export interface ChipProps {
  color?: string;
  done?: boolean;
  as?: 'li' | 'span';
  className?: string;
  children: ReactNode;
}

export function Chip({ color, done, as: Tag = 'li', className, children }: ChipProps) {
  return (
    <Tag className={cls('chip', done && 'done', className)} style={color ? cssVars({ c: color }) : undefined}>
      {color && <Dot color={color} />}
      {children}
      {done ? ' ✓' : ''}
    </Tag>
  );
}
