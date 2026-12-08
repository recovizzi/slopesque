// A card that leans toward the pointer (openspec add-decks-app, « Une carte qui penche »): `useTilt` and `Tilt`.
// useTilt({ max, off }) gives a callback ref; on its element, while a mouse or a pen moves over it, it writes
// --tilt-x and --tilt-y (the lean, in degrees: ±max), --glare-x and --glare-y (the pointer, in %) and --glare-o (the
// light, 0 → 1), eased once per frame of the screen (a spring-like lerp) until they settle; back to flat when the
// pointer leaves. The pointer is read against the box measured on enter (no feedback from the lean itself). Only with
// a real pointer (`hover: hover` and `pointer: fine`): nothing on a touch screen; under `prefers-reduced-motion:
// reduce`, no lean (the light only). `off`: no tilt (a card being dragged: it eases back to flat on the next move).
// While it tilts, the element has `data-tilting`. The CSS (tilt.css) turns the variables into the lean (transform)
// and the light (opacity, a gradient): only transform and opacity move.
// Tilt: the box that tilts — `<div class="tilt">` (or `<button type="button">`: `as="button"`, grabbed: cursor grab,
// no button chrome, a gold focus ring) holding `.tilt-in` (what leans: the children, and the light `.tilt-glare` over
// them). It fills its parent (the parent sets the size); the corners of a card (11.7% / 8.3%), a drop shadow that
// falls away from the light, a perspective of 600 px. `lifted`: picked up (bigger, a larger shadow, cursor grabbing).
//   as        `div` (the default) or `button`
//   max, off  as useTilt (max 12°)
//   lifted    picked up
// The other attributes go to the element (aria-*, onPointerDown, onKeyDown, onDragStart…). The children: an
// `<svg class="card-svg">` fills the box (any `svg` child of .tilt-in does); a pile of cards may stack them with
// translateZ (.tilt-in keeps preserve-3d). Sheet: tilt.css; its custom properties --tilt-glare, --tilt-sheen,
// --tilt-shadow, --tilt-shadow-lift (colours), --tilt-lift (the scale when lifted), --tilt-radius (the corners),
// --tilt-focus (the focus ring's colour).
import { useEffect, useEffectEvent, useState, type HTMLAttributes, type ReactNode } from 'react';
import { reducedMotion } from '../../lib/motion';
import { cls } from '../cls';

/** A real pointer: tilts only with it. */
const FINE = '(hover: hover) and (pointer: fine)';
const EASE = 0.16; // of the distance left, per frame
const KEYS = ['x', 'y', 'gx', 'gy', 'on'] as const;
const media = (q: string) => typeof matchMedia === 'function' && matchMedia(q).matches;

export interface TiltOptions {
  /** The largest lean, in degrees (12 by default). */
  max?: number;
  /** No tilt: a card being dragged (it eases back to flat). */
  off?: boolean;
}

export function useTilt<T extends HTMLElement>({ max = 12, off = false }: TiltOptions = {}) {
  const [el, setEl] = useState<T | null>(null);
  const isOff = useEffectEvent(() => off);
  useEffect(() => {
    if (!el || !media(FINE)) return;
    let box: DOMRect | null = null,
      raf = 0;
    const target = { x: 0, y: 0, gx: 50, gy: 50, on: 0 },
      now = { ...target };
    const write = () => {
      el.style.setProperty('--tilt-x', now.x.toFixed(2));
      el.style.setProperty('--tilt-y', now.y.toFixed(2));
      el.style.setProperty('--glare-x', `${now.gx.toFixed(1)}%`);
      el.style.setProperty('--glare-y', `${now.gy.toFixed(1)}%`);
      el.style.setProperty('--glare-o', now.on.toFixed(3));
    };
    const frame = () => {
      let moving = false;
      for (const k of KEYS) {
        const d = target[k] - now[k];
        now[k] = Math.abs(d) < 0.01 ? target[k] : now[k] + d * EASE;
        if (now[k] !== target[k]) moving = true;
      }
      write();
      raf = moving ? requestAnimationFrame(frame) : 0;
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const enter = () => {
      box = el.getBoundingClientRect();
    };
    const leave = () => {
      box = null;
      Object.assign(target, { x: 0, y: 0, on: 0 });
      delete el.dataset.tilting;
      kick();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (isOff()) return leave();
      box ??= el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const px = Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)),
        py = Math.min(1, Math.max(0, (e.clientY - box.top) / box.height));
      const lean = reducedMotion() ? 0 : max;
      target.x = (0.5 - py) * 2 * lean; // rotateX > 0: the top goes back (the pointer at the top)
      target.y = (px - 0.5) * 2 * lean; // rotateY > 0: the right side goes back (the pointer on the right)
      target.gx = px * 100;
      target.gy = py * 100;
      target.on = 1;
      el.dataset.tilting = '';
      kick();
    };
    el.addEventListener('pointerenter', enter);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('pointerenter', enter);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [el, max]);
  return setEl;
}

export interface TiltProps extends HTMLAttributes<HTMLElement>, TiltOptions {
  as?: 'div' | 'button';
  /** Picked up: bigger, a larger shadow, cursor grabbing. */
  lifted?: boolean;
  children?: ReactNode;
}

export function Tilt({ as = 'div', max, off, lifted, className, children, ...rest }: TiltProps) {
  const tilt = useTilt<HTMLElement>({ max, off });
  const c = cls('tilt', lifted && 'lifted', className);
  const inner = (
    <span className="tilt-in">
      {children}
      <span className="tilt-glare" />
    </span>
  );
  return as === 'button' ? (
    <button {...rest} ref={tilt} type="button" className={c}>
      {inner}
    </button>
  ) : (
    <div {...rest} ref={tilt} className={c}>
      {inner}
    </div>
  );
}
