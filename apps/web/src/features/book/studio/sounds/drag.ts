// A sound carried to a page of the frieze (openspec add-book-app, book-app « Poser les sons sur les pages »; spec
// F-175): a sound of the list or « Silence » by its handle, or a mark of the frieze to another page. The pointer — a
// mouse, a pen, a finger: the handles take no scrolling (`touch-action: none`) — carries it past a few pixels; the page
// under it (`data-frieze-page`) is where it lands; let go elsewhere, nothing changes. Near an edge of the frieze it
// scrolls. A click right after a drag is not a click (it chooses, the drag already placed).
import type { SoundMark, SoundTrack } from '@slopesque/book';
import { useState, type PointerEvent, type RefObject } from 'react';

/** Past this many pixels the pointer carries. */
export const CARRY_FROM = 6;
/** Within this many pixels of the frieze's side (less than half a page: a page near the side is still reached), it
 *  scrolls by `EDGE_STEP`. */
const EDGE = 12;
const EDGE_STEP = 14;

/** What is carried: a mark to put (a sound's id or « Silence »), or the mark of a page's track. */
export type Carried = { kind: 'new'; mark: SoundMark } | { kind: 'move'; track: SoundTrack; from: string };

export interface Held {
  what: Carried;
  /** The page under the pointer (null: none), and the pointer (the ghost follows it). */
  over: string | null;
  x: number;
  y: number;
}

export interface SoundDrag {
  held: Held | null;
  /** The handlers of a handle carrying `what`. */
  handle(what: Carried): {
    onPointerDown(e: PointerEvent<HTMLElement>): void;
    onClickCapture(e: { preventDefault(): void; stopPropagation(): void }): void;
  };
}

/** The frieze's page under the point, or null. */
const pageAt = (x: number, y: number): string | null =>
  document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-frieze-page]')?.dataset.friezePage ?? null;

/** `onDrop`: what was carried, and the page it was let go on. `scroller`: the frieze's scrolled box. */
export function useSoundDrag(
  onDrop: (what: Carried, pageId: string) => void,
  scroller: RefObject<HTMLElement | null>,
): SoundDrag {
  const [held, setHeld] = useState<Held | null>(null);
  const [dragged, setDragged] = useState(false);
  return {
    held,
    handle: what => ({
      onPointerDown: e => {
        setDragged(false);
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        const x0 = e.clientX,
          y0 = e.clientY;
        let carrying = false;
        let over: string | null = null;
        const move = (m: globalThis.PointerEvent) => {
          if (!carrying && Math.hypot(m.clientX - x0, m.clientY - y0) < CARRY_FROM) return;
          carrying = true;
          over = pageAt(m.clientX, m.clientY);
          const box = scroller.current;
          const r = box?.getBoundingClientRect();
          if (box && r && m.clientY >= r.top && m.clientY <= r.bottom) {
            if (m.clientX < r.left + EDGE) box.scrollLeft -= EDGE_STEP;
            else if (m.clientX > r.right - EDGE) box.scrollLeft += EDGE_STEP;
          }
          setHeld({ what, over, x: m.clientX, y: m.clientY });
        };
        const up = (u: globalThis.PointerEvent) => {
          removeEventListener('pointermove', move);
          removeEventListener('pointerup', up);
          removeEventListener('pointercancel', up);
          setHeld(null);
          setDragged(carrying);
          if (carrying && u.type === 'pointerup' && over) onDrop(what, over);
        };
        addEventListener('pointermove', move);
        addEventListener('pointerup', up);
        addEventListener('pointercancel', up);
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
