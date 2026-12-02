// A scrolling area under a thin, discreet scrollbar of its own (openspec: add-poll-app, « Défilement discret du
// compositeur »; the apps rail's row, the Sondage's page): the browser's bar hidden (no arrows, no room taken: nothing
// around it changes size), a thumb drawn over its edge — its length and place as parts of the area, none while
// everything fits. The scrolling stays the browser's own (wheel, trackpad, touch, keyboard, scrollIntoView, focus);
// the thumb is decorative (`aria-hidden`, it takes no pointer): it shows where you are, it is not grabbed.
//   orientation   `vertical` (the default) or `horizontal`
//   className     the root (placement, size: `max-height`, `width`…; the view inherits its max-height)
//   viewClassName the scrolling element itself (its layout: `display: flex`, `gap`, padding…)
//   ref           the scrolling element (to scroll it, observe it, or add a behaviour: a wheel, a drag)
//   measureOn     a value that changes when the content does, in a way the area can't see (its children's own
//                 resizing and adding or removing are watched already)
// The other attributes go to the scrolling element. CSS: scroll-area.css; its custom property `--scroll-thumb` (the
// thumb's colour, the muted text colour half transparent by default).
import { useEffect, useState, type ComponentProps, type Ref } from 'react';
import { cls, cssVars } from '../cls';

export interface ScrollAreaProps extends ComponentProps<'div'> {
  orientation?: 'horizontal' | 'vertical';
  viewClassName?: string;
  ref?: Ref<HTMLDivElement>;
  measureOn?: unknown;
}

/** The thumb: its length and its start as parts of the area (0 to 1); null while everything fits. */
export interface Thumb {
  len: number;
  at: number;
}
export function thumbOf(
  o: 'horizontal' | 'vertical',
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

/** The area's thumb, measured again when the area or one of its children resizes, when children come or go, when it
 *  scrolls, or when `measureOn` changes. */
function useThumb(el: HTMLDivElement | null, o: 'horizontal' | 'vertical', measureOn: unknown) {
  const [thumb, setThumb] = useState<Thumb | null>(null);
  useEffect(() => {
    if (!el) return;
    const measure = () => {
      const next = thumbOf(o, el);
      setThumb(t => (t?.len === next?.len && t?.at === next?.at ? t : next));
    };
    const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure); // told once at once
    const watch = () => {
      ro?.disconnect();
      ro?.observe(el);
      for (const c of el.children) ro?.observe(c);
    };
    watch();
    const mo = typeof MutationObserver === 'undefined' ? null : new MutationObserver(() => (watch(), measure()));
    mo?.observe(el, { childList: true });
    el.addEventListener('scroll', measure, { passive: true });
    measure();
    return () => {
      ro?.disconnect();
      mo?.disconnect();
      el.removeEventListener('scroll', measure);
    };
  }, [el, o, measureOn]);
  return thumb;
}

export function ScrollArea({
  orientation = 'vertical',
  className,
  viewClassName,
  ref,
  measureOn,
  children,
  ...rest
}: ScrollAreaProps) {
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const thumb = useThumb(el, orientation, measureOn);
  const own = (node: HTMLDivElement | null) => {
    setEl(node);
    if (typeof ref === 'function') ref(node);
    else if (ref) ref.current = node;
  };
  return (
    <div className={cls('scroll-area', orientation, className)}>
      <div {...rest} ref={own} className={cls('scroll-area-view', viewClassName)}>
        {children}
      </div>
      {thumb && <span className="scroll-thumb" aria-hidden="true" style={cssVars({ len: thumb.len, at: thumb.at })} />}
    </div>
  );
}
