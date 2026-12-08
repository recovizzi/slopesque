// A button that opens a Menu next to it: the open state, the Popover that holds both and the Menu, in one piece.
// Props: `trigger(open, toggle)` (the button: it sets `aria-haspopup="menu"`, `aria-expanded={open}` and `onClick`
// itself), `label` (the menu's accessible name), `side` (as Menu: `bottom` by default), `tone`, `className` (the
// Popover's: its placement, an e2e hook), `children(close)` (the menu's items, each closing it as it acts).
import { useState, type ReactNode } from 'react';
import { Menu, type MenuProps } from './Menu';
import { Popover } from './Popover';

export interface MenuButtonProps {
  label: string;
  trigger: (open: boolean, toggle: () => void) => ReactNode;
  side?: MenuProps['side'];
  tone?: MenuProps['tone'];
  className?: string;
  children: (close: () => void) => ReactNode;
}

export function MenuButton({ label, trigger, side = 'bottom', tone, className, children }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className={className}
      trigger={trigger(open, () => setOpen(!open))}
    >
      <Menu side={side} tone={tone} label={label}>
        {children(() => setOpen(false))}
      </Menu>
    </Popover>
  );
}
