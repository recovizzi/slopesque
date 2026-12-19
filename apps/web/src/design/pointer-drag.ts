// A drag by the pointer, the mechanism of the pieces that carry something somewhere (a page of a list, a sound to a
// page): pressed on an element (the primary button), the pointer drags once it is past `from` pixels; its moves and its
// end are followed on the window, by its id. A finger may first have to hold still (`holdTouch`: `TOUCH_HOLD_MS`,
// within `TOUCH_SLOP` pixels): one that moves before does nothing (the list scrolls under it). Let go, the drag drops;
// Escape (taken before any other listener of the key) or a cancelled pointer stops it without a drop, and what is let
// go after an Escape does nothing. The click that ends a drag is no click (swallowed by `onClickCapture`), and only
// that one: the next click or Entrée is one. Unmounted in the middle of a gesture, its listeners and its timer go.
//   onPick   the drag starts (past the threshold, or held): show the thing held
//   onMove   each move of a drag, its pointer
//   onDrop   let go during a drag, its pointer
//   onStop   the drag is over, whatever way (dropped, cancelled, Escape)
import { useEffect, useRef, type PointerEvent as ReactPointerEvent } from 'react';

/** Past this many pixels the pointer drags. */
export const DRAG_FROM = 6;
/** How long a finger stays down, still, to pick a thing up (a long press). */
export const TOUCH_HOLD_MS = 500;
/** How far a finger may move (px) and still be holding: beyond, it scrolls. */
export const TOUCH_SLOP = 10;

export interface PointerDragOptions<T> {
  onPick?: (what: T, at: PointerPoint) => void;
  onMove?: (what: T, at: PointerPoint) => void;
  onDrop: (what: T, at: PointerPoint) => void;
  onStop?: (what: T) => void;
  /** A finger holds still first (a mouse or a pen drags past the threshold). */
  holdTouch?: boolean;
  /** Past this many pixels the pointer drags (DRAG_FROM by default). */
  from?: number;
}

/** Where the pointer is (the viewport's pixels). */
export interface PointerPoint {
  clientX: number;
  clientY: number;
}

export interface PointerDragHandlers {
  onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
  onClickCapture(e: { preventDefault(): void; stopPropagation(): void }): void;
}

const far = (a: PointerPoint, b: PointerPoint, px: number) =>
  Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) > px;

/** The handlers of an element that starts the drag of `what` (`handlers(what)`): see the head comment. */
export function usePointerDrag<T>(o: PointerDragOptions<T>): { handlers(what: T): PointerDragHandlers } {
  /** What the gesture under way leaves behind (its listeners, its timer): run when it ends or the piece goes. */
  const gesture = useRef<(() => void) | null>(null);
  /** The click that ends a drag is swallowed: set at its end, cleared on the next tick. */
  const swallow = useRef(false);
  useEffect(
    () => () => {
      gesture.current?.();
      gesture.current = null;
    },
    [],
  );

  const end = () => {
    gesture.current?.();
    gesture.current = null;
  };

  /** Follows the pointer `id`, from `start`; `picked`: already picked up (a finger's hold). */
  const follow = (what: T, id: number, start: PointerPoint, picked: boolean) => {
    let dragging = picked;
    let cancelled = false;
    const finish = () => {
      if (!dragging) return;
      swallow.current = true;
      setTimeout(() => (swallow.current = false));
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id || cancelled) return;
      if (!dragging) {
        if (!far(e, start, o.from ?? DRAG_FROM)) return;
        dragging = true;
        o.onPick?.(what, e);
      }
      o.onMove?.(what, e);
    };
    const onEnd = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      end();
      finish();
      if (cancelled || !dragging) return;
      if (e.type === 'pointerup') o.onDrop(what, e);
      o.onStop?.(what);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !dragging || cancelled) return;
      e.preventDefault();
      e.stopPropagation();
      cancelled = true;
      o.onStop?.(what);
    };
    addEventListener('pointermove', onMove);
    addEventListener('pointerup', onEnd);
    addEventListener('pointercancel', onEnd);
    addEventListener('keydown', onKey, true);
    gesture.current = () => {
      removeEventListener('pointermove', onMove);
      removeEventListener('pointerup', onEnd);
      removeEventListener('pointercancel', onEnd);
      removeEventListener('keydown', onKey, true);
    };
    if (picked) o.onPick?.(what, start);
  };

  /** A finger down: kept still long enough, it picks the thing up; moved or lifted before, nothing. */
  const hold = (what: T, id: number, start: PointerPoint) => {
    const give = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (e.type === 'pointermove' && !far(e, start, TOUCH_SLOP)) return;
      end();
    };
    const timer = setTimeout(() => {
      end();
      follow(what, id, start, true);
    }, TOUCH_HOLD_MS);
    addEventListener('pointermove', give);
    addEventListener('pointerup', give);
    addEventListener('pointercancel', give);
    gesture.current = () => {
      clearTimeout(timer);
      removeEventListener('pointermove', give);
      removeEventListener('pointerup', give);
      removeEventListener('pointercancel', give);
    };
  };

  return {
    handlers: what => ({
      onPointerDown: e => {
        if (e.button !== 0) return;
        end();
        const start = { clientX: e.clientX, clientY: e.clientY };
        if (o.holdTouch && e.pointerType === 'touch') hold(what, e.pointerId, start);
        else follow(what, e.pointerId, start, false);
      },
      onClickCapture: e => {
        if (!swallow.current) return;
        swallow.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    }),
  };
}
