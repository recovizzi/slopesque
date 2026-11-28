// A horizontal line that separates two parts of a list or a page (`.divider`, role="separator"), with its label in
// the middle when it has one (« Aujourd'hui » between the chat's days). Props: `label` (also its accessible name),
// `className`; the other attributes go to the <div>. In a list, its user wraps it in its own <li>. Classes: `.divider`,
// `.divider-label`.
import type { ComponentProps } from 'react';
import { cls } from '../cls';

export type DividerProps = Omit<ComponentProps<'div'>, 'children'> & { label?: string };

export function Divider({ label, className, ...rest }: DividerProps) {
  return (
    <div role="separator" aria-label={label} className={cls('divider', className)} {...rest}>
      {label && <span className="divider-label">{label}</span>}
    </div>
  );
}
