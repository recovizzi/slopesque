// The open apps' bubbles in motion (openspec add-personal-apps; design.md, decision 7): FLIP — after a render that
// changed their order, each bubble that moved starts from its old place and slides to its new one; a new one rises
// from below; one closing stays a moment (Rail.tsx keeps it, `.is-leaving`: rail.css slides it down) then goes. Nothing
// moves under prefers-reduced-motion. And the row's scrolling: the wheel scrolls it sideways, a mouse drags it.
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';

export const MOVE_MS = 300; // --duration-slow: a bubble leaving (rail.css)
export const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The children `[data-flip]` of `box` slide from where they were to where they are, each time `order` changes. */
export function useFlip(box: RefObject<HTMLElement | null>, order: string) {
  const last = useRef<Map<string, number> | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const still = reduced(),
      before = last.current,
      now = new Map<string, number>();
    for (const c of el.querySelectorAll<HTMLElement>('[data-flip]')) {
      const id = c.dataset.flip ?? '',
        x = c.offsetLeft;
      now.set(id, x);
      if (still || !before || typeof c.animate !== 'function' || c.classList.contains('is-leaving')) continue;
      const was = before.get(id);
      const frames =
        was === undefined
          ? [
              { transform: 'translateY(100%)', opacity: 0 },
              { transform: 'none', opacity: 1 },
            ]
          : was !== x
            ? [{ transform: `translateX(${was - x}px)` }, { transform: 'none' }]
            : null;
      if (frames) c.animate(frames, { duration: MOVE_MS, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
    last.current = now;
  }, [box, order]);
}

/** A row that scrolls sideways: the wheel (its vertical turn) scrolls it, a mouse drags it; a click after a drag is
 *  not a click. */
export function useSideScroll(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let from: { x: number; left: number; id: number } | null = null,
      dragged = false;
    const wheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return;
      from = { x: e.clientX, left: el.scrollLeft, id: e.pointerId };
      dragged = false;
    };
    const move = (e: PointerEvent) => {
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      if (!dragged && Math.abs(dx) < 5) return;
      if (!dragged) el.setPointerCapture?.(e.pointerId);
      dragged = true;
      el.scrollLeft = from.left - dx;
    };
    const up = () => {
      from = null;
    };
    const click = (e: MouseEvent) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', click, true);
    return () => {
      el.removeEventListener('wheel', wheel);
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('click', click, true);
    };
  }, [box]);
}

/** The row's own thin scrollbar (the native one hidden: the same everywhere, no arrows, no room taken): its thumb's
 *  width and start as parts of the row's width; null while everything fits. Measured again when the row resizes, scrolls
 *  or `order` changes. */
export function useScrollThumb(box: RefObject<HTMLElement | null>, order: string) {
  const [thumb, setThumb] = useState<{ w: number; x: number } | null>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const { scrollWidth: sw, clientWidth: cw, scrollLeft: sl } = el;
      const next = sw > cw + 1 ? { w: cw / sw, x: sl / sw } : null;
      setThumb(t => (t?.w === next?.w && t?.x === next?.x ? t : next));
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure); // told once at once
    ro?.observe(el);
    el.addEventListener('scroll', measure, { passive: true });
    return () => {
      ro?.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [box, order]);
  return thumb;
}
