// A list whose rows are moved by a handle (openspec: add-poll-app, « Réordonner les choix »; the Sondage's choices):
// the mechanism is `useSortable`, the handle `SortHandle` (a grip button on the row's left).
//   Pointer (mouse, pen, touch): grab the handle, the row follows the pointer and the other rows slide aside to
//   open its place (a transform with a transition, none under prefers-reduced-motion); letting go moves it there.
//   Keyboard: the handle is a button in the Tab order; ↑ / ↓ (or Alt + ↑ / ↓) move the row by one, the focus stays on
//   its handle, and the new rank is said by a live region (`describe`).
// The list (an <ol>, or a Stack as ol) takes `attach` (a callback ref: the pointer and the keys are listened on it); its rows are its direct children holding a handle (other children — a panel opened
// under a row — are ignored: `onGrab` closes them before a drag measures anything); each row has `handleProps(i)` on its
// handle. The list is not reordered here: `onMove(from, to)` is told, and the owner reorders its data (rows with a
// stable `key`, so a row keeps its field, its picture, its focus).
//   count      the number of rows
//   onMove     a row (index `from`) goes to `to`
//   describe   what a screen reader hears after a keyboard move (« Choix 2 sur 4 »)
//   onGrab     a drag starts, or the keyboard moves a row: e.g. close what is open under the rows
// CSS: sortable.css (`.sort-held` the row held, `.sort-aside` the others, a VisuallyHidden live region).
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { IconButton, type IconButtonProps } from '../primitives/IconButton';
import { VisuallyHidden } from '../primitives/VisuallyHidden';

export interface SortableOptions {
  count: number;
  onMove: (from: number, to: number) => void;
  describe: (to: number, count: number) => string;
  onGrab?: () => void;
}

interface Held {
  from: number;
  to: number;
  rows: HTMLElement[];
  tops: number[];
  heights: number[];
  gap: number;
  y0: number;
  started: boolean;
  id: number;
}

const DRAG_PX = 4; // under this, a click on the handle is not a drag
export const MOVE_KEYS = ['ArrowUp', 'ArrowDown'];

/** The rows of the list (its direct children with a handle), top to bottom. */
const rowsOf = (list: HTMLElement) =>
  [...list.children].filter(
    (c): c is HTMLElement => c instanceof HTMLElement && !!c.querySelector('[data-sort-handle]'),
  );

/** Where a row's top goes in `order` (row indices, top to bottom), the rows keeping their heights and the gap. */
export function layout(order: number[], tops: number[], heights: number[], gap: number) {
  const out: number[] = [];
  let y = tops[0] ?? 0;
  for (const k of order) {
    out[k] = y;
    y += (heights[k] ?? 0) + gap;
  }
  return out;
}
/** Where the row `from`, its centre at `centre`, would drop: the number of other rows whose centre is above it. */
export const dropAt = (from: number, centre: number, tops: number[], heights: number[]) =>
  tops.filter((t, k) => k !== from && t + (heights[k] ?? 0) / 2 < centre).length;
/** The list once its item `from` moved to the place `to` (the others keep their order): the owner's `onMove`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = list.filter((_, k) => k !== from);
  out.splice(to, 0, list[from]!);
  return out;
}
/** The rows' order once `from` moved to `to`. */
export const moved = (n: number, from: number, to: number) =>
  moveItem(
    Array.from({ length: n }, (_, k) => k),
    from,
    to,
  );

export function useSortable({ count, onMove, describe, onGrab }: SortableOptions) {
  const [list, setList] = useState<HTMLElement | null>(null), // a callback ref: the list's element
    [said, setSaid] = useState<{ text: string; focus: number } | null>(null);
  const move = useEffectEvent(onMove),
    say = useEffectEvent((to: number) => describe(to, count)),
    grab = useEffectEvent(() => onGrab?.());

  // after a keyboard move, the focus back on the moved row's handle (React may have moved its element)
  useEffect(() => {
    if (said) list?.querySelector<HTMLElement>(`[data-sort-handle="${said.focus}"]`)?.focus();
  }, [said, list]);

  // the drag and the keys, listened on the list (the handles inside it): one drag at a time
  useEffect(() => {
    if (!list) return;
    let held: Held | null = null;
    const handleOf = (e: Event) =>
      e.target instanceof Element ? e.target.closest<HTMLElement>('[data-sort-handle]') : null;
    const settle = () => {
      for (const r of rowsOf(list)) {
        r.style.transform = '';
        r.classList.remove('sort-held', 'sort-aside');
      }
      held = null;
    };
    const down = (e: PointerEvent) => {
      const handle = handleOf(e);
      if (!handle || held || (e.pointerType === 'mouse' && e.button !== 0)) return;
      held = {
        from: Number(handle.dataset.sortHandle),
        to: -1,
        rows: [],
        tops: [],
        heights: [],
        gap: 0,
        y0: e.clientY,
        started: false,
        id: e.pointerId,
      };
      held.to = held.from;
      grab(); // what it closes is gone from the page by the first move
    };
    const start = (h: Held, handle: HTMLElement) => {
      const rows = rowsOf(list),
        rects = rows.map(r => r.getBoundingClientRect());
      h.rows = rows;
      h.tops = rects.map(r => r.top);
      h.heights = rects.map(r => r.height);
      h.gap = rects.length > 1 ? Math.max(0, rects[1]!.top - rects[0]!.bottom) : 0;
      h.started = true;
      rows.forEach((r, k) => r.classList.add(k === h.from ? 'sort-held' : 'sort-aside'));
      handle.setPointerCapture?.(h.id);
    };
    const moveTo = (e: PointerEvent) => {
      const handle = handleOf(e);
      if (!held || !handle || e.pointerId !== held.id) return;
      const dy = e.clientY - held.y0;
      if (!held.started) {
        if (Math.abs(dy) < DRAG_PX) return;
        start(held, handle);
      }
      const h = held;
      h.to = dropAt(h.from, h.tops[h.from]! + h.heights[h.from]! / 2 + dy, h.tops, h.heights);
      const tops = layout(moved(h.rows.length, h.from, h.to), h.tops, h.heights, h.gap);
      h.rows.forEach((r, k) => {
        r.style.transform = `translateY(${k === h.from ? dy : tops[k]! - h.tops[k]!}px)`;
      });
    };
    const up = (e: PointerEvent) => {
      const h = held;
      if (!h || e.pointerId !== h.id) return;
      settle();
      if (h.started && h.to !== h.from) move(h.from, h.to);
    };
    const key = (e: KeyboardEvent) => {
      const handle = handleOf(e);
      if (!handle) return;
      if (held?.started && e.key === 'Escape') {
        e.stopPropagation();
        settle();
        return;
      }
      if (!MOVE_KEYS.includes(e.key) || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const from = Number(handle.dataset.sortHandle),
        to = from + (e.key === 'ArrowUp' ? -1 : 1);
      if (to < 0 || to >= rowsOf(list).length) return;
      grab();
      move(from, to);
      setSaid({ text: say(to), focus: to });
    };
    list.addEventListener('pointerdown', down);
    list.addEventListener('pointermove', moveTo);
    list.addEventListener('pointerup', up);
    list.addEventListener('pointercancel', settle);
    list.addEventListener('keydown', key);
    return () => {
      list.removeEventListener('pointerdown', down);
      list.removeEventListener('pointermove', moveTo);
      list.removeEventListener('pointerup', up);
      list.removeEventListener('pointercancel', settle);
      list.removeEventListener('keydown', key);
      settle();
    };
  }, [list]);

  /** The handle of the row `i`. */
  const handleProps = (i: number) => ({ 'data-sort-handle': i });
  const live: ReactNode = (
    <VisuallyHidden role="status" aria-live="polite">
      {said?.text}
    </VisuallyHidden>
  );
  return { attach: setList, handleProps, live };
}

export type SortHandleProps = Omit<IconButtonProps, 'icon' | 'size'>;

/** The grip button of a row: `label` names it (« Déplacer le choix »); `handleProps(i)` of `useSortable` goes on it. */
export const SortHandle = ({ className, ...rest }: SortHandleProps) => (
  <IconButton icon="grip" size="sm" className={`sort-handle${className ? ` ${className}` : ''}`} {...rest} />
);
