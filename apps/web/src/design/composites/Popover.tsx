// Something that opens next to its trigger (a Menu, a small panel): the trigger and the content in one wrapper
// (`.popover`, the place the content is set against: menu.css), so a pointer down outside it, or Escape, closes it
// (useDismiss). Its menu is kept in view: opened against a button near an edge of its panel, or of the window that
// clips it (Dessin's editor in a low panel), it is moved back inside the free space (lib/floating.ts shiftInto: CSS
// `translate`), 8 px from its sides — while its trigger is in that space (a trigger scrolled out of the page, as in the
// ?kit page, keeps its menu by it); and, on the glass, the surface that holds it rises above its neighbours
// (glass.css), so a bar placed later never hides it.
// Props: open, onClose, trigger (its onClick toggles `open`; aria-expanded={open}), className (placement, e2e hooks:
// `.plus-wrap`), children. CSS: menu.css (no custom property).
import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { shiftInto } from '../../lib/floating';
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

/** The room a box has: the view, cut by the nearest ancestor that clips what overflows it. */
function room(from: Element) {
  const view = { top: 0, left: 0, right: innerWidth, bottom: innerHeight };
  for (let e = from.parentElement; e; e = e.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(e);
    if (overflowX !== 'visible' || overflowY !== 'visible') {
      const r = e.getBoundingClientRect();
      return {
        top: Math.max(view.top, r.top),
        left: Math.max(view.left, r.left),
        right: Math.min(view.right, r.right),
        bottom: Math.min(view.bottom, r.bottom),
      };
    }
  }
  return view;
}

type Box = { top: number; left: number; right: number; bottom: number };
const overlaps = (a: Box, b: Box) => a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right;

export function Popover({ open, onClose, trigger, className, children }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, onClose, open);
  useLayoutEffect(() => {
    const menu = ref.current?.querySelector<HTMLElement>(':scope > .menu');
    if (!open || !menu) return;
    menu.style.translate = '';
    const free = room(menu);
    // its trigger out of that room (scrolled out of a page): the menu stays by it, never thrown far from it
    if (!overlaps(ref.current!.getBoundingClientRect(), free)) return;
    const { dx, dy } = shiftInto(menu.getBoundingClientRect(), free);
    if (dx || dy) menu.style.translate = `${dx}px ${dy}px`;
  });
  return (
    <div ref={ref} className={cls('popover', className)}>
      {trigger}
      {open && children}
    </div>
  );
}
