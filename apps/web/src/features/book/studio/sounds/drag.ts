// A sound carried to a page of the frieze (openspec add-book-app, book-app « Poser les sons sur les pages »; spec
// F-175): a sound of the list or « Silence » by its handle, or a mark of the frieze to another page. The pointer — a
// mouse, a pen, a finger: the handles take no scrolling (`touch-action: none`) — carries it past a few pixels; the page
// under it (`data-frieze-page`) is where it lands; let go elsewhere, nothing changes; Escape cancels the drag. Near an
// edge of the frieze it scrolls. The pointer's mechanics (threshold, Escape, the click after a drag: not a click, the
// drag already placed) are the library's `usePointerDrag`.
import type { SoundMark, SoundTrack } from '@slopesque/book';
import { useRef, useState, type PointerEvent, type RefObject } from 'react';
import { usePointerDrag, type PointerPoint } from '../../../../design';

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
const pageAt = ({ clientX, clientY }: PointerPoint): string | null =>
  document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>('[data-frieze-page]')?.dataset.friezePage ?? null;

/** The frieze scrolled by a step when the point is near one of its sides. */
function scrollNearEdge(box: HTMLElement, at: PointerPoint) {
  const r = box.getBoundingClientRect();
  if (at.clientY < r.top || at.clientY > r.bottom) return;
  if (at.clientX < r.left + EDGE) box.scrollLeft -= EDGE_STEP;
  else if (at.clientX > r.right - EDGE) box.scrollLeft += EDGE_STEP;
}

/** `onDrop`: what was carried, and the page it was let go on. `scroller`: the frieze's scrolled box. */
export function useSoundDrag(
  onDrop: (what: Carried, pageId: string) => void,
  scroller: RefObject<HTMLElement | null>,
): SoundDrag {
  const [held, setHeld] = useState<Held | null>(null);
  /** The page under the pointer at its last move (where a drop lands). */
  const over = useRef<string | null>(null);
  const drag = usePointerDrag<Carried>({
    onMove: (what, at) => {
      over.current = pageAt(at);
      if (scroller.current) scrollNearEdge(scroller.current, at);
      setHeld({ what, over: over.current, x: at.clientX, y: at.clientY });
    },
    onDrop: what => {
      if (over.current) onDrop(what, over.current);
    },
    onStop: () => {
      over.current = null;
      setHeld(null);
    },
  });
  return { held, handle: what => drag.handlers(what) };
}
