// A list of actions (`.menu`, role="menu") that opens next to its button, in a Popover (`.popover`, which holds both):
// above it, its right edge on the button's (`side="top"`, the default), below it (`side="bottom"`), or to its right,
// its top on the button's (`side="right"`: a vertical toolbar's, the text editor's lists and blocks). Its items scroll
// in it (a ScrollArea, `.menu-scroll`) when it is held lower than they need (the Popover holds it within its room).
// Up and Down (Home, End) go from one item to the next — not from a field, whose keys they are —; Escape and a click
// outside are the Popover's. An item: MenuItem (an icon,
// a text; `checked`: one choice of a set — a sort —, `menuitemradio` with its tick, `.menu-check`; `disabled`; `tip`: its tooltip — the library's, HoverTip — and its description for screen readers: a disabled
// item with a tip says why, and stays reachable by the pointer and the keyboard (`aria-disabled`, its click ignored);
// `keys`: its keyboard shortcut, at its right in a `<kbd>` (`.menu-keys`); `danger`: an action that destroys — « Supprimer » — in
// the danger colour, `.danger`). MenuSection: its items under a short,
// discreet title (`.menu-section`, `.menu-section-title`), a group named by it; a section with no item is not shown
// (an owner's items that render nothing: a profile without the feature). A choice among a few in a menu: a Segmented
// with `menu` (its options the menu's radio items). A setting in a menu: MenuSub (MenuSub.tsx), a row that opens its
// own submenu in the menu's place.
import { createContext, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';
import { Floating } from './Floating';
import { useGlassTone } from './GlassTone';
import { ScrollArea } from './ScrollArea';

export interface MenuProps {
  label?: string;
  side?: 'top' | 'bottom' | 'right' | 'free';
  /** `glass`: opened from the glass (out of it), in its colours. */
  tone?: 'plain' | 'glass';
  className?: string;
  /** Its first item is focused when it opens. */
  autoFocus?: boolean;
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
  if (!step || e.defaultPrevented || (e.target as HTMLElement).matches('input, textarea')) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')].filter(
    i => !i.closest('[hidden]'), // the main items while a submenu is shown
  );
  if (!items.length) return;
  e.preventDefault();
  items[step(items.indexOf(document.activeElement as HTMLElement), items.length)].focus();
}

/** A Menu's submenus (MenuSub): the one shown (its id, null: the menu's own items) and where it is drawn. */
export interface MenuSubs {
  shown: string | null;
  show(id: string | null): void;
  slot: HTMLElement | null;
}
export const SubsContext = createContext<MenuSubs | null>(null);

export function Menu({ label, side = 'top', tone = 'plain', className, autoFocus, children }: MenuProps) {
  const glassTone = useGlassTone();
  const ref = useRef<HTMLDivElement>(null);
  const [shown, show] = useState<string | null>(null);
  const [slot, setSlot] = useState<HTMLDivElement | null>(null);
  useEffect(() => {
    if (autoFocus) ref.current?.querySelector<HTMLElement>('[role^="menuitem"]:not(:disabled)')?.focus();
  }, [autoFocus]);
  return (
    <div
      ref={ref}
      className={cls('menu', side !== 'top' && side, tone === 'glass' && 'glass-tone', className)}
      data-glass={tone === 'glass' ? glassTone : null}
      role="menu"
      aria-label={label}
      onKeyDown={arrows}
    >
      <SubsContext value={{ shown, show, slot }}>
        <ScrollArea className="menu-scroll" viewClassName="menu-items" hidden={shown !== null}>
          {children}
        </ScrollArea>
        <div ref={setSlot} className="menu-sub-slot" hidden={shown === null} />
      </SubsContext>
    </div>
  );
}

export function MenuItem({
  icon,
  onClick,
  checked,
  disabled,
  tip,
  keys,
  danger,
  children,
}: {
  icon?: IconName;
  onClick: () => void;
  /** One choice of a set: true for the one chosen (its tick), false for the others. */
  checked?: boolean;
  disabled?: boolean;
  tip?: string;
  /** Its keyboard shortcut (« Ctrl+B »), shown at its right. */
  keys?: string;
  /** An action that destroys: in the danger colour. */
  danger?: boolean;
  children: ReactNode;
}) {
  const id = useId();
  // disabled with a reason: still hovered and focused, so the tip can say it
  const said = disabled && !!tip;
  return (
    <>
      <button
        type="button"
        role={checked === undefined ? 'menuitem' : 'menuitemradio'}
        className={danger ? 'danger' : undefined}
        aria-checked={checked}
        onClick={said ? undefined : onClick}
        disabled={disabled && !said}
        aria-disabled={said || undefined}
        data-tip={tip}
        aria-describedby={tip ? id : undefined}
      >
        {icon && <Icon name={icon} />}
        {children}
        {keys && <kbd className="menu-keys">{keys}</kbd>}
        {checked && <Icon name="check" className="menu-check" />}
      </button>
      {tip && (
        <span id={id} hidden>
          {tip}
        </span>
      )}
    </>
  );
}

/** A titled section of a Menu: its title, then its items (MenuItem, a Segmented with `menu`, a row of them). */
export function MenuSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <div className="menu-section" role="group" aria-labelledby={id}>
      <p id={id} className="menu-section-title">
        {title}
      </p>
      {children}
    </div>
  );
}

export interface FloatingMenuProps {
  anchor: HTMLElement;
  /** Where it opened from, when its anchor is a point of the view (Floating's `from`). */
  from?: HTMLElement | null;
  onClose: () => void;
  label: string;
  className?: string;
  /** Just below the anchor, left edges aligned (`under`, the default: a link), placed like a popover at its content's
   *  width (`hug`: a button on a bar), or under the anchor at its content's width (`point`: a context menu, its anchor
   *  the point of the click). */
  place?: 'under' | 'hug' | 'point';
  /** What gets the focus back on Escape (the anchor by default). */
  focusBack?: HTMLElement | null;
  /** Its largest width and height (px). */
  maxW?: number;
  maxH?: number;
  children: ReactNode;
}

export function FloatingMenu({
  anchor,
  from,
  onClose,
  label,
  className,
  place = 'under',
  focusBack,
  maxW = 280,
  maxH = 240,
  children,
}: FloatingMenuProps) {
  return (
    <Floating
      anchor={anchor}
      from={from}
      onClose={onClose}
      portal
      fit
      under={place !== 'hug'}
      hug={place !== 'under'}
      maxW={maxW}
      maxH={maxH}
      className={cls('floating-menu', className)}
      onKeyDown={e => {
        if (e.key === 'Escape') (focusBack ?? anchor).focus(); // before the Floating closes it
      }}
    >
      <Menu label={label} side="free" autoFocus>
        {children}
      </Menu>
    </Floating>
  );
}
