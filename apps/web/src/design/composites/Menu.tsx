// A list of actions (`.menu`, role="menu") that opens next to its button, in a Popover (`.popover`, which holds both):
// above it, its right edge on the button's (`side="top"`, the default), below it (`side="bottom"`), or to its right,
// its top on the button's (`side="right"`: a vertical toolbar's, the text editor's lists and blocks). Up and Down
// (Home, End) go from one item to the next; Escape and a click outside are the Popover's. An item: MenuItem (an icon,
// a text; `checked`: one choice of a set — a sort —, `menuitemradio` with its tick, `.menu-check`; `disabled`; `tip`: its tooltip — the library's, HoverTip — and its description for screen readers: a disabled
// item with a tip says why, and stays reachable by the pointer and the keyboard (`aria-disabled`, its click ignored);
// `keys`: its keyboard shortcut, at its right in a `<kbd>` (`.menu-keys`); `danger`: an action that destroys — « Supprimer » — in
// the danger colour, `.danger`). MenuSection: its items under a short,
// discreet title (`.menu-section`, `.menu-section-title`), a group named by it; a section with no item is not shown
// (an owner's items that render nothing: a profile without the feature). A choice among a few in a menu: a Segmented
// with `menu` (its options the menu's radio items).
// Props: label (its accessible name), side, tone, className (placement, a hook for the e2e: `.choice-menu`), children.
// `side="free"`: placed by its owner (FloatingMenu). `tone="glass"`: opened from a button on the glass but not inside
// it (a round IconButton tone="glass"), the glass's colours (`.glass-tone`, glass.css: dark, its text light, its tick
// an accent disc) and the tone of the interface it is in (GlassTone); inside a glass surface or a Floating opened from it,
// a Menu takes them by itself.
// FloatingMenu: a Menu next to an element that is no button of its own (a link in a text): in a Floating rendered in
// <body> (never cut by a scrolling list), just below the element (above when no room), left edges aligned, its
// height its items' (`place`, `maxW`, `maxH`); its first item focused when it opens
// (`autoFocus`, which a Menu takes alone too); Escape gives
// the focus back to the element, Escape or a click outside closes it (the Floating's). Props: anchor, onClose, label,
// className, children (MenuItem: each one closes it as it acts — its owner's onClick).
// CSS: menu.css (no custom property).
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';
import { Floating } from './Floating';
import { useGlassTone } from './GlassTone';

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
  if (!step) return;
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)')];
  if (!items.length) return;
  e.preventDefault();
  items[step(items.indexOf(document.activeElement as HTMLElement), items.length)].focus();
}

export function Menu({ label, side = 'top', tone = 'plain', className, autoFocus, children }: MenuProps) {
  const glassTone = useGlassTone();
  const ref = useRef<HTMLDivElement>(null);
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
      {children}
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
