// Something that opens next to its trigger (a Menu, a small panel): the trigger and the content in one wrapper
// (`.popover`, the place the content is set against: menu.css), so a pointer down outside it, or Escape, closes it
// (useDismiss).
// Props: open, onClose, trigger (its onClick toggles `open`; aria-expanded={open}), className (placement, e2e hooks:
// `.plus-wrap`), children. CSS: menu.css (no custom property).
import { useRef, type ReactNode } from 'react';
import { cls } from '../cls';
import { useDismiss } from '../hooks';

export interface PopoverProps {
  open: boolean;
  onClose: () => void;
  /** The button that opens it (its onClick toggles `open`; aria-expanded={open}). */
  trigger: ReactNode;
  className?: string;
  children: ReactNode;
}

export function Popover({ open, onClose, trigger, className, children }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, open);
  return (
    <div ref={ref} className={cls('popover', className)}>
      {trigger}
      {open && children}
    </div>
  );
}
