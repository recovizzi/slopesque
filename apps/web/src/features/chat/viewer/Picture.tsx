// The picture in the image viewer (openspec: add-image-viewer): at its rest place, zoomed, panned and turned by its
// view (model.ts); the wheel and the touchpad's pinch (ctrl + wheel) zoom it around the pointer — a listener that is
// not passive, so neither the chat under it scrolls nor the page zooms —; a drag pans it once zoomed (mouse, finger);
// a corner's handle (shown on hover and focus) turns it freely; a double click covers the area or puts it back. It
// grows from its thumbnail when it opens (nothing moves under prefers-reduced-motion). A click on it never closes the
// viewer: it is the picture, not the backdrop.
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { cls, cssVars } from '../../../design';
import {
  angleOf,
  dragAngle,
  pan,
  toggleCover,
  wheelFactor,
  zoomAt,
  zoomed,
  type Fit,
  type Point,
  type Size,
  type View,
} from './model';

const CORNERS = ['nw', 'ne', 'se', 'sw'] as const;
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A change of the view, given the rest fit and the area of the moment (ViewerContent's `act`). */
export type Act = (f: (v: View, fit: Fit, area: Size) => View) => void;

interface PictureProps {
  src: string;
  label: string;
  fit: Fit;
  view: View;
  /** Where the area is on the page (the pointer's coordinates into the area's). */
  areaAt: () => DOMRect | null;
  act: Act;
  /** The free angle set by a corner's drag. */
  onFree: (deg: number) => void;
  /** Its own size, once loaded. */
  onSize: (s: Size) => void;
  /** The thumbnail it opened from (it grows from there). */
  from: Element | null;
}

type Drag = { kind: 'pan'; last: Point } | { kind: 'turn'; centre: Point; start: Point; free: number };

export function Picture({ src, label, fit, view, areaAt, act, onFree, onSize, from }: PictureProps) {
  const el = useRef<HTMLDivElement>(null),
    drag = useRef<Drag | null>(null);
  const [moving, setMoving] = useState(false);
  const toArea = (x: number, y: number): Point => {
    const r = areaAt();
    return { x: x - (r?.left ?? 0), y: y - (r?.top ?? 0) };
  };

  // the wheel over the picture zooms it; ctrl + wheel (a pinch) anywhere in the viewer never zooms the page
  const onWheel = useEffectEvent((e: WheelEvent) => {
    const on = el.current?.contains(e.target as Node);
    if (!on && !e.ctrlKey) return;
    e.preventDefault();
    if (!on) return;
    const at = toArea(e.clientX, e.clientY),
      f = wheelFactor(e.deltaY, e.deltaMode, e.ctrlKey);
    act((v, fit, area) => zoomAt(v, f, at, fit, area));
  });
  useEffect(() => {
    const box = el.current?.closest('.lightbox');
    if (!box) return;
    const wheel = (e: Event) => onWheel(e as WheelEvent);
    box.addEventListener('wheel', wheel, { passive: false });
    return () => box.removeEventListener('wheel', wheel);
  }, []);

  // it grows from its thumbnail (or fades in), once
  useEffect(() => {
    const pic = el.current;
    if (!pic || reduced()) return;
    const to = pic.getBoundingClientRect(),
      t = from instanceof HTMLElement && from.isConnected ? from.getBoundingClientRect() : null;
    const start =
      t && t.width > 0
        ? `translate(-50%, -50%) translate(${t.left + t.width / 2 - (to.left + to.width / 2)}px, ${
            t.top + t.height / 2 - (to.top + to.height / 2)
          }px) scale(${t.width / to.width})`
        : 'translate(-50%, -50%) scale(0.92)';
    pic.animate(
      [
        { transform: start, opacity: t ? 0.6 : 0 },
        { transform: 'translate(-50%, -50%)', opacity: 1 },
      ],
      {
        duration: 260,
        easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
      },
    );
  }, [from]);

  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const corner = (e.target as Element).closest('.viewer-handle');
    if (corner) {
      const r = e.currentTarget.getBoundingClientRect();
      const centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      drag.current = { kind: 'turn', centre, start: { x: e.clientX, y: e.clientY }, free: view.free };
    } else if (zoomed(view)) drag.current = { kind: 'pan', last: { x: e.clientX, y: e.clientY } };
    else return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setMoving(true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const now = { x: e.clientX, y: e.clientY };
    if (d.kind === 'turn') return onFree(d.free + dragAngle(d.centre, d.start, now));
    const dx = now.x - d.last.x,
      dy = now.y - d.last.y;
    d.last = now;
    act((v, fit, area) => pan(v, dx, dy, fit, area));
  }
  function up() {
    drag.current = null;
    setMoving(false);
  }

  return (
    <div
      ref={el}
      className={cls('viewer-pic', moving && 'is-moving', zoomed(view) && 'is-zoomed')}
      style={cssVars({
        cx: fit.cx,
        cy: fit.cy,
        w: fit.w,
        h: fit.h,
        x: view.x,
        y: view.y,
        a: angleOf(view),
        s: view.scale,
        inv: 1 / view.scale,
      })}
      role="img"
      aria-label={label}
      tabIndex={0}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onDoubleClick={e => {
        if (!(e.target as Element).closest('.viewer-handle')) act(toggleCover);
      }}
    >
      <img
        src={src}
        alt=""
        draggable={false}
        onLoad={e => onSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
      />
      {CORNERS.map(c => (
        <span key={c} className={`viewer-handle ${c}`} aria-hidden="true" />
      ))}
    </div>
  );
}
