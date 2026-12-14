// A page moved in the page list (openspec add-book-app, book-app « Liste des pages »; spec F-053): grabbed with the
// mouse or a pen, it follows the pointer past a few pixels and lands on the page it is let go over (the target shows
// it, `data-drop`); a finger scrolls the list (its long press is the page's menu). From the keyboard, Alt + ← / →
// (↑ / ↓) moves the focused page by one. A click right after a drag is not a click. Only an interior page moves (the
// covers and the blank page added stay: the model says so too).
import { useState, type KeyboardEvent, type PointerEvent } from 'react';

/** Past this many pixels the pointer drags. */
export const DRAG_FROM = 6;

export interface PageDrag {
  /** The page held and the one under the pointer (null: none). */
  from: number | null;
  over: number | null;
  /** The handlers of the page at `index` (`movable`: an interior page). */
  props(
    index: number,
    movable: boolean,
  ): {
    onPointerDown(e: PointerEvent<HTMLElement>): void;
    onKeyDown(e: KeyboardEvent<HTMLElement>): void;
    onClickCapture(e: { preventDefault(): void; stopPropagation(): void }): void;
  };
}

/** The page index under the point (its element's `data-index`), or null. */
function indexAt(x: number, y: number): number | null {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-index]');
  const i = el ? Number(el.dataset.index) : NaN;
  return Number.isInteger(i) ? i : null;
}

export function usePageDrag(onMove: (from: number, to: number) => void): PageDrag {
  const [held, setHeld] = useState<{ from: number; over: number | null } | null>(null);
  const [dragged, setDragged] = useState(false);
  return {
    from: held?.from ?? null,
    over: held?.over ?? null,
    props: (index, movable) => ({
      onPointerDown: e => {
        setDragged(false);
        if (!movable || e.pointerType === 'touch' || e.button !== 0) return;
        const x0 = e.clientX,
          y0 = e.clientY;
        let moving = false;
        let over: number | null = null;
        const move = (m: globalThis.PointerEvent) => {
          if (!moving && Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_FROM) return;
          moving = true;
          over = indexAt(m.clientX, m.clientY);
          setHeld({ from: index, over });
        };
        const up = () => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          setHeld(null);
          setDragged(moving);
          if (moving && over !== null && over !== index) onMove(index, over);
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
      },
      onKeyDown: e => {
        if (!movable || !e.altKey) return;
        const d =
          e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
        if (!d) return;
        e.preventDefault();
        onMove(index, index + d);
      },
      onClickCapture: e => {
        if (!dragged) return;
        setDragged(false);
        e.preventDefault();
        e.stopPropagation();
      },
    }),
  };
}
