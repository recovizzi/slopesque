// A setting in a Menu: a row (`.menu-sub-row`: its icon, its name, its value now at its right, `.menu-value`, and a
// chevron) that opens its own submenu in the menu's place — never beside it, so it fits any panel —: a back row
// (`.menu-back`, « ‹ » and its name) above what it holds (`.menu-sub`: a field, a list…). Right arrow or a click opens
// it, its first field or item focused; the back row, Left arrow (from an item) or Escape go back to the menu's items,
// the row focused again. An action stays a MenuItem; one level of submenu.
// Props: label (its name), value (what it is set to now, shown at its right), icon, children (the submenu: MenuItem,
// MenuSection, a field, a ScrollArea of items). CSS: menu.css.
import { use, useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useEscape } from '../hooks';
import { Icon, type IconName } from '../primitives/Icon';
import { SubsContext } from './Menu';

export interface MenuSubProps {
  label: string;
  /** What it is set to now (« 12 pt »). */
  value?: ReactNode;
  icon?: IconName;
  children: ReactNode;
}

/** What gets the focus when a submenu opens: its first field, else its first item. */
const FIRST = 'input:not(:disabled), textarea:not(:disabled), [role^="menuitem"]:not(:disabled)';

export function MenuSub({ label, value, icon, children }: MenuSubProps) {
  const subs = use(SubsContext);
  const id = useId();
  const row = useRef<HTMLButtonElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const open = subs?.shown === id;
  const returning = useRef(false);
  const back = () => {
    returning.current = true;
    subs?.show(null);
  };
  useEscape(back, open);
  useEffect(() => {
    if (open) body.current?.querySelector<HTMLElement>(FIRST)?.focus();
    else if (returning.current) {
      returning.current = false;
      row.current?.focus(); // shown again
    }
  }, [open]);
  const leave = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' || (e.target as HTMLElement).matches('input, textarea')) return;
    e.preventDefault();
    back();
  };
  return (
    <>
      <button
        ref={row}
        type="button"
        role="menuitem"
        className="menu-sub-row"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => subs?.show(id)}
        onKeyDown={e => {
          if (e.key !== 'ArrowRight') return;
          e.preventDefault();
          subs?.show(id);
        }}
      >
        {icon && <Icon name={icon} />}
        {label}
        {value != null && <span className="menu-value">{value}</span>}
        <Icon name="chevronRight" className="menu-more" />
      </button>
      {open &&
        subs?.slot &&
        createPortal(
          <div className="menu-sub" role="group" aria-label={label} onKeyDown={leave}>
            <button type="button" role="menuitem" className="menu-back" aria-label={`Retour — ${label}`} onClick={back}>
              <Icon name="chevronLeft" />
              {label}
            </button>
            <div ref={body} className="menu-sub-body">
              {children}
            </div>
          </div>,
          subs.slot,
        )}
    </>
  );
}
