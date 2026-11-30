// The picture in the image viewer (openspec: add-image-viewer): at its rest place, zoomed, panned and turned by its
// view (model.ts); the wheel and the touchpad's pinch (ctrl + wheel) zoom it around the pointer — a listener that is
// not passive, so neither the chat under it scrolls nor the page zooms —; a drag pans it once zoomed (mouse, finger);
// a corner's handle (a small dark dot, shown on hover and focus), dragged, turns it freely round its centre and zooms
// it by its distance to the centre (one gesture for both); a double click covers the area or puts it back. It
// grows from its thumbnail when it opens (nothing moves under prefers-reduced-motion). A click on it never closes the
// viewer: it is the picture, not the backdrop.
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { cls, cssVars } from '../../../design';
import {
  angleOf,
  dragAngle,
  dragCorner,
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
  /** Its own size, once loaded. */
  onSize: (s: Size) => void;
  /** The thumbnail it opened from (it grows from there). */
  from: Element | null;
}

/** A drag: panning (its last point), or a corner (the picture's centre, where it was grabbed, the view then, the
 *  angle followed so far — summed move by move, so a full turn of the pointer turns it a full turn). */
type Drag =
  | { kind: 'pan'; last: Point }
  | { kind: 'corner'; centre: Point; from: Point; last: Point; start: View; turned: number };

export function Picture({ src, label, fit, view, areaAt, act, onSize, from }: PictureProps) {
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
      const centre = { x: r.left + r.width / 2, y: r.top + r.height / 2 },
        at = { x: e.clientX, y: e.clientY };
      drag.current = { kind: 'corner', centre, from: at, last: at, start: view, turned: 0 };
    } else if (zoomed(view)) drag.current = { kind: 'pan', last: { x: e.clientX, y: e.clientY } };
    else return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setMoving(true);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const now = { x: e.clientX, y: e.clientY };
    if (d.kind === 'corner') {
      d.turned += dragAngle(d.centre, d.last, now);
      d.last = now;
      const { start, turned, centre, from } = d;
      return act((_, fit, area) => dragCorner(start, turned, centre, from, now, fit, area));
    }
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
