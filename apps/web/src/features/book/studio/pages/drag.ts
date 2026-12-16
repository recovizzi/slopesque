// A page moved in the page list (openspec add-book-app, book-app « Liste des pages »; spec F-053): grabbed with the
// mouse or a pen, it follows the pointer past a few pixels and lands on the page it is let go over (the target shows
// it, `data-drop`). A finger first holds it (`TOUCH_HOLD_MS`, kept still): a finger that moves before scrolls the list;
// once held, the page is picked up (shown held) and the finger drags it, the list no longer scrolling under it: its
// touch moves are held back by a listener on the list that is there before any touch starts (a browser lets a touch
// move be cancelled only when a non-passive listener was in place at its start). From the keyboard, Alt + ← / →
// (↑ / ↓) moves the focused page by one. A click right after a drag or a hold is not a click. Only an interior page
// moves (the covers and the blank page added stay: the model says so too).
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';

/** Past this many pixels the pointer drags. */
export const DRAG_FROM = 6;
/** How long a finger stays down, still, to pick a page up. */
export const TOUCH_HOLD_MS = 500;
/** How far a finger may move (px) and still be holding: beyond, it scrolls. */
const TOUCH_SLOP = 10;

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

/** Listens to the moves and the end (up or cancel) of the pointer `id` on the window; returns what stops listening. */
function track(
  id: number,
  onMove: (e: globalThis.PointerEvent) => void,
  onEnd: (e: globalThis.PointerEvent) => void,
): () => void {
  const move = (e: globalThis.PointerEvent) => {
    if (e.pointerId === id) onMove(e);
  };
  const end = (e: globalThis.PointerEvent) => {
    if (e.pointerId === id) onEnd(e);
  };
  addEventListener('pointermove', move);
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  return () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', end);
    removeEventListener('pointercancel', end);
  };
}

/** The page drag of the list `list` (the element that holds the pages and scrolls them). */
export function usePageDrag(list: RefObject<HTMLElement | null>, onMove: (from: number, to: number) => void): PageDrag {
  const [held, setHeld] = useState<{ from: number; over: number | null } | null>(null);
  const [dragged, setDragged] = useState(false);
  /** A finger drags a page: the list's touch moves are held back. */
  const picked = useRef(false);
  useEffect(() => {
    const el = list.current;
    const holdBack = (e: TouchEvent) => {
      if (picked.current && e.cancelable) e.preventDefault();
    };
    el?.addEventListener('touchmove', holdBack, { passive: false });
    return () => el?.removeEventListener('touchmove', holdBack);
  }, [list]);

  /** Follows the pointer `id` from (x0, y0); `byHold`: already picked up (a finger's hold), else past DRAG_FROM. */
  const follow = (index: number, id: number, x0: number, y0: number, byHold: boolean) => {
    let moving = byHold;
    let over: number | null = byHold ? index : null;
    picked.current = byHold;
    if (byHold) setHeld({ from: index, over });
    const stop = track(
      id,
      m => {
        if (!moving && Math.hypot(m.clientX - x0, m.clientY - y0) < DRAG_FROM) return;
        moving = true;
        over = indexAt(m.clientX, m.clientY);
        setHeld({ from: index, over });
      },
      e => {
        stop();
        picked.current = false;
        setHeld(null);
        setDragged(moving);
        if (e.type === 'pointerup' && moving && over !== null && over !== index) onMove(index, over);
      },
    );
  };

  /** A finger down on the page at `index`: kept still long enough, it picks the page up; moved or lifted, nothing. */
  const hold = (index: number, id: number, x0: number, y0: number) => {
    const stop = track(
      id,
      m => {
        if (Math.hypot(m.clientX - x0, m.clientY - y0) > TOUCH_SLOP) give();
      },
      () => give(),
    );
    const timer = setTimeout(() => {
      stop();
      follow(index, id, x0, y0, true);
    }, TOUCH_HOLD_MS);
    const give = () => {
      clearTimeout(timer);
      stop();
    };
  };

  return {
    from: held?.from ?? null,
    over: held?.over ?? null,
    props: (index, movable) => ({
      onPointerDown: e => {
        setDragged(false);
        if (!movable || e.button !== 0) return;
        if (e.pointerType === 'touch') hold(index, e.pointerId, e.clientX, e.clientY);
        else follow(index, e.pointerId, e.clientX, e.clientY, false);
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
