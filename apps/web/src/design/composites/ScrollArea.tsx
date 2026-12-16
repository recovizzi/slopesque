// THE scrolling area of the app (openspec: update-scroll-area, « Barre de défilement de l'application »; first
// add-poll-app, « Défilement discret du compositeur »): every zone that scrolls is one. The browser's bar hidden (no
// arrows, no room taken: nothing around it changes size), a thin thumb drawn over the edge instead — its length and
// place as parts of the area, none while everything fits. The scrolling stays the browser's own (wheel, trackpad,
// touch, keyboard, scrollIntoView, focus); the view is the accessible scroller, the bar is `aria-hidden`.
// With a mouse: a strip along the edge (`.scroll-track`, a little wider than the thumb, over the content) grows the
// thumb when the pointer comes onto it, without moving anything; the thumb is grabbed and dragged (the scroll follows
// while the button is held, even outside the area); a press on the strip outside the thumb scrolls a page towards
// it; the wheel over the strip scrolls the area. No strip for a finger (`hover: none` and `pointer: coarse`): it scrolls the view.
//   orientation   `vertical` (the default) or `horizontal`
//   as            the scrolling element's tag: `div` (the default), `ul` / `ol` (a list's lines), `main`
//   className     the root (placement, size: `flex`, `max-height`, `width`…; the view is stretched to its height)
//   viewClassName the scrolling element itself (its layout: `display: flex`, `gap`, padding…)
//   ref           the scrolling element (to scroll it, observe it, or add a behaviour: a wheel, a drag)
//   measureOn     a value that changes when the content does, in a way the area can't see (its children's own
//                 resizing and adding or removing are watched already)
// `revealIn(view, el, { inline, block })` brings an element into view by scrolling the view alone (never an ancestor,
// as `scrollIntoView` does when the view can't scroll far enough).
// The other attributes go to the scrolling element. While the thumb is near the pointer or dragged, the root has
// `data-grip` (`near`, `drag`). CSS: scroll-area.css; its custom properties `--scroll-thumb` (the thumb's colour),
// `--scroll-thumb-on` (near or dragged), `--scroll-hit` (the strip's width).
import {
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
  type Ref,
} from 'react';
import { cls, cssVars } from '../cls';

type Orientation = 'horizontal' | 'vertical';
export interface ScrollAreaProps extends HTMLAttributes<HTMLElement> {
  orientation?: Orientation;
  as?: 'div' | 'ul' | 'ol' | 'main';
  viewClassName?: string;
  ref?: Ref<HTMLElement>;
  measureOn?: unknown;
}

/** The thumb: its length and its start as parts of the area (0 to 1); null while everything fits. */
export interface Thumb {
  len: number;
  at: number;
}
export function thumbOf(
  o: Orientation,
  m: {
    scrollWidth: number;
    clientWidth: number;
    scrollLeft: number;
    scrollHeight: number;
    clientHeight: number;
    scrollTop: number;
  },
): Thumb | null {
  const [size, view, start] =
    o === 'vertical' ? [m.scrollHeight, m.clientHeight, m.scrollTop] : [m.scrollWidth, m.clientWidth, m.scrollLeft];
  return size > view + 1 ? { len: view / size, at: start / size } : null;
}

/** Along the bar, in pixels: the content's size, the view's, and the track's length. */
export interface Rail {
  size: number;
  view: number;
  track: number;
}
/** The scroll a drag of the thumb gives: the pointer's travel along the track, as much of the content (the thumb is to
 *  the track what the view is to the content), held between the start and the end. */
export function dragScroll(from: number, travel: number, r: Rail): number {
  if (r.track <= 0) return from;
  return Math.min(Math.max(0, r.size - r.view), Math.max(0, from + (travel * r.size) / r.track));
}
/** A press on the track at `pos` (pixels from its start): -1 before the thumb, 1 after it (a page that way), 0 on it. */
export function pageToward(pos: number, thumb: Thumb, track: number): -1 | 0 | 1 {
  return pos < thumb.at * track ? -1 : pos > (thumb.at + thumb.len) * track ? 1 : 0;
}
/** Where an element is brought, along one axis: in the middle (as far as the view scrolls), or just into view. */
export type RevealAlign = 'center' | 'nearest';

/** The scroll along one axis that brings [start, start + size] into [vStart, vStart + vSize] (0: already there). */
export function revealDelta(start: number, size: number, vStart: number, vSize: number, align: RevealAlign): number {
  if (align === 'center') return start + size / 2 - (vStart + vSize / 2);
  if (start < vStart) return start - vStart;
  const past = start + size - (vStart + vSize);
  return past > 0 ? Math.min(past, start - vStart) : 0;
}

/** `el` brought into view inside the scrolling element `view` (a ScrollArea's ref) alone. `el.scrollIntoView` scrolls
 *  every scrolling ancestor too — a box that hides its overflow, the panel's page — when the view can't scroll far
 *  enough: this moves nothing but `view` (the browser holds it between its ends). */
export function revealIn(
  view: HTMLElement,
  el: HTMLElement,
  { inline = 'nearest', block = 'nearest' }: { inline?: RevealAlign; block?: RevealAlign } = {},
) {
  const v = view.getBoundingClientRect(),
    r = el.getBoundingClientRect();
  const dx = revealDelta(r.left, r.width, v.left + view.clientLeft, view.clientWidth, inline);
  const dy = revealDelta(r.top, r.height, v.top + view.clientTop, view.clientHeight, block);
  if (dx) view.scrollLeft += dx;
  if (dy) view.scrollTop += dy;
}

const PAGE = 0.9; // a page: the view, less a little to keep the reader's place
const LINE = 16; // a wheel's line (deltaMode 1), in pixels

/** The area's thumb, measured again when the area or one of its children resizes, when children come or go, when it
 *  scrolls, when an animation running inside it at one of those moments ends (a child sliding to its new place
 *  stretches the content while it runs, and no observer sees a transform end), or when `measureOn` changes. */
function useThumb(el: HTMLElement | null, o: Orientation, measureOn: unknown) {
  const [thumb, setThumb] = useState<Thumb | null>(null);
  useEffect(() => {
    if (!el) return;
    let live = true;
    const measure = () => {
      if (!live) return;
      const next = thumbOf(o, el);
      setThumb(t => (t?.len === next?.len && t?.at === next?.at ? t : next));
    };
    const awaited = new WeakSet<Animation>();
    const check = () => {
      measure();
      for (const a of el.getAnimations?.({ subtree: true }) ?? [])
        if (!awaited.has(a)) {
          awaited.add(a);
          a.finished.then(measure, measure); // cancelled: what it moved is back in place too
        }
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(check); // told once at once
    const watch = () => {
      ro?.disconnect();
      ro?.observe(el);
      for (const c of el.children) ro?.observe(c);
    };
    watch();
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => (watch(), check()));
    mo?.observe(el, { childList: true });
    el.addEventListener('scroll', measure, { passive: true });
    check();
    return () => {
      live = false;
      ro?.disconnect();
      mo?.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [el, o, measureOn]);
  return thumb;
}

/** The wheel over the track (a sibling of the view, not inside it) scrolls the view, along the bar. */
function useTrackWheel(track: HTMLElement | null, view: HTMLElement | null, o: Orientation) {
  useEffect(() => {
    if (!track || !view) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const page = o === 'vertical' ? view.clientHeight : view.clientWidth,
        k = e.deltaMode === 1 ? LINE : e.deltaMode === 2 ? page : 1;
      if (o === 'vertical') view.scrollBy({ top: e.deltaY * k });
      else view.scrollBy({ left: (e.deltaX || e.deltaY) * k });
    };
    track.addEventListener('wheel', wheel, { passive: false });
    return () => track.removeEventListener('wheel', wheel);
  }, [track, view, o]);
}

type Grip = 'near' | 'drag' | null;

export function ScrollArea({
  orientation = 'vertical',
  as = 'div',
  className,
  viewClassName,
  ref,
  measureOn,
  children,
  ...rest
}: ScrollAreaProps) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  const [track, setTrack] = useState<HTMLDivElement | null>(null);
  const [grip, setGrip] = useState<Grip>(null);
  const drag = useRef<{ id: number; from: number; at: number } | null>(null);
  const thumb = useThumb(el, orientation, measureOn);
  useTrackWheel(track, el, orientation);
  const vertical = orientation === 'vertical';
  const own = (node: HTMLElement | null) => {
    setEl(node);
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };
  const along = (e: ReactPointerEvent) => (vertical ? e.clientY : e.clientX);

  function grab(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0 || !el) return;
    e.preventDefault(); // no text selected, no focus moved
    e.stopPropagation(); // not a press on the track
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, from: along(e), at: vertical ? el.scrollTop : el.scrollLeft };
    setGrip('drag');
  }
  function move(e: ReactPointerEvent<HTMLElement>) {
    const d = drag.current;
    if (d?.id !== e.pointerId || !el || !track) return;
    const rail: Rail = vertical
      ? { size: el.scrollHeight, view: el.clientHeight, track: track.clientHeight }
      : { size: el.scrollWidth, view: el.clientWidth, track: track.clientWidth };
    const to = dragScroll(d.at, along(e) - d.from, rail);
    el.scrollTo(vertical ? { top: to } : { left: to });
  }
  function release(e: ReactPointerEvent<HTMLElement>) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    const r = track?.getBoundingClientRect();
    const over = !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    setGrip(over ? 'near' : null);
  }
  function page(e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0 || !el || !track || !thumb) return;
    e.preventDefault();
    const r = track.getBoundingClientRect();
    const dir = vertical
      ? pageToward(e.clientY - r.top, thumb, r.height)
      : pageToward(e.clientX - r.left, thumb, r.width);
    if (vertical) el.scrollBy({ top: dir * el.clientHeight * PAGE });
    else el.scrollBy({ left: dir * el.clientWidth * PAGE });
  }

  const View = as,
    shown = thumb ? grip : null; // the thumb gone (everything fits): nothing held
  return (
    <div className={cls('scroll-area', orientation, className)} data-grip={shown ?? undefined}>
      <View {...rest} ref={own} className={cls('scroll-area-view', viewClassName)}>
        {children}
      </View>
      {thumb && (
        <div
          ref={setTrack}
          className="scroll-track"
          aria-hidden="true"
          onPointerDown={page}
          onPointerEnter={() => setGrip(g => g ?? 'near')}
          onPointerLeave={() => setGrip(g => (g === 'drag' ? g : null))}
        >
          <span
            className="scroll-thumb"
            style={cssVars({ len: thumb.len, at: thumb.at })}
            onPointerDown={grab}
            onPointerMove={move}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          />
        </div>
      )}
    </div>
  );
}
