// A list of actions (`.menu`, role="menu") that opens next to its button, in a Popover (`.popover`, which holds both):
// above it, its right edge on the button's (`side="top"`, the default), or below it (`side="bottom"`). Up and Down
// (Home, End) go from one item to the next; Escape and a click outside are the Popover's. An item: MenuItem (an icon,
// a text; `disabled`; `tip`: its tooltip — the library's, HoverTip — and its description for screen readers: a disabled
// item with a tip says why, and stays reachable by the pointer and the keyboard (`aria-disabled`, its click ignored)).
// Props: label (its accessible name), side, className (placement, a hook for the e2e: `.choice-menu`), children.
// CSS: menu.css (no custom property). Historical class: `.plus-menu` (the chat's « + », chat/media.css until 9.8).
import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';

export interface MenuProps {
  label?: string;
  side?: 'top' | 'bottom';
  className?: string;
  children: ReactNode;
}

const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowUp: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_, n) => n - 1,
};

function arrows(e: KeyboardEvent<HTMLDivElement>) {
  const step = STEP[e.key];
  if (!step) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)')];
  if (!items.length) return;
  e.preventDefault();
  items[step(items.indexOf(document.activeElement as HTMLElement), items.length)].focus();
}

export const Menu = ({ label, side = 'top', className, children }: MenuProps) => (
  <div
    className={cls('menu', side === 'bottom' && 'bottom', className)}
    role="menu"
    aria-label={label}
    onKeyDown={arrows}
  >
    {children}
  </div>
);

export function MenuItem({
  icon,
  onClick,
  disabled,
  tip,
  children,
}: {
  icon?: IconName;
  onClick: () => void;
  disabled?: boolean;
  tip?: string;
  children: ReactNode;
}) {
  const id = useId();
  // disabled with a reason: still hovered and focused, so the tip can say it
  const said = disabled && !!tip;
  return (
    <>
      <button
        type="button"
        role="menuitem"
        onClick={said ? undefined : onClick}
        disabled={disabled && !said}
        aria-disabled={said || undefined}
        data-tip={tip}
        aria-describedby={tip ? id : undefined}
      >
        {icon && <Icon name={icon} />}
        {children}
      </button>
      {tip && (
        <span id={id} hidden>
          {tip}
        </span>
      )}
    </>
  );
}
