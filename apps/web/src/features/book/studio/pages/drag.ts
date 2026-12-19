// A page moved in the page list (openspec add-book-app, book-app « Liste des pages »; spec F-053): grabbed with the
// mouse or a pen, it follows the pointer past a few pixels and lands on the page it is let go over (the target shows
// it, `data-drop`); Escape cancels the drag. A finger first holds it (`TOUCH_HOLD_MS`, kept still): a finger that
// moves before scrolls the list; once held, the page is picked up (shown held) and the finger drags it, the list no
// longer scrolling under it: its touch moves are held back by a listener on the list that is there before any touch
// starts (a browser lets a touch move be cancelled only when a non-passive listener was in place at its start). From
// the keyboard, Alt + ← / → (↑ / ↓) moves the focused page by one. The pointer's mechanics (threshold, hold, Escape,
// the click after a drag) are the library's `usePointerDrag`. Only an interior page moves (the covers and the blank
// page added stay: the model says so too).
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { usePointerDrag, type PointerPoint } from '../../../../design';

export interface PageDrag {
  /** The page held and the one under the pointer (null: none). */
  from: number | null;
  over: number | null;
  /** The handlers of the page at `index` (`movable`: an interior page). */
  props(
    index: number,
    movable: boolean,
  ): {
    onPointerDown?(e: PointerEvent<HTMLElement>): void;
    onKeyDown(e: KeyboardEvent<HTMLElement>): void;
    onClickCapture?(e: { preventDefault(): void; stopPropagation(): void }): void;
  };
}

/** The page index under the point (its element's `data-index`), or null. */
function indexAt({ clientX, clientY }: PointerPoint): number | null {
  const el = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-index]');
  const i = el ? Number(el.dataset.index) : NaN;
  return Number.isInteger(i) ? i : null;
}

/** The page drag of the list `list` (the element that holds the pages and scrolls them). */
export function usePageDrag(list: RefObject<HTMLElement | null>, onMove: (from: number, to: number) => void): PageDrag {
  const [held, setHeld] = useState<{ from: number; over: number | null } | null>(null);
  /** A finger drags a page: the list's touch moves are held back. */
  const picked = useRef(false);
  /** The page under the pointer at its last move (where a drop lands). */
  const over = useRef<number | null>(null);
  useEffect(() => {
    const el = list.current;
    const holdBack = (e: TouchEvent) => {
      if (picked.current && e.cancelable) e.preventDefault();
    };
    el?.addEventListener('touchmove', holdBack, { passive: false });
    return () => el?.removeEventListener('touchmove', holdBack);
  }, [list]);

  const aim = (from: number, to: number | null) => {
    over.current = to;
    setHeld({ from, over: to });
  };
  const drag = usePointerDrag<number>({
    holdTouch: true,
    // picked up over itself (a finger's hold); past the threshold, the move that follows aims at once
    onPick: index => {
      picked.current = true;
      aim(index, index);
    },
    onMove: (index, at) => aim(index, indexAt(at)),
    onDrop: index => {
      if (over.current !== null && over.current !== index) onMove(index, over.current);
    },
    onStop: () => {
      picked.current = false;
      over.current = null;
      setHeld(null);
    },
  });

  return {
    from: held?.from ?? null,
    over: held?.over ?? null,
    props: (index, movable) => ({
      ...(movable ? drag.handlers(index) : {}),
      onKeyDown: e => {
        if (!movable || !e.altKey) return;
        const d =
          e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
        if (!d) return;
        e.preventDefault();
        onMove(index, index + d);
      },
    }),
  };
}
