// A card of the app's table taken by the pointer (DeckTable, openspec: add-decks-app): lifted after a few pixels,
// leaning with its speed, the last one touched on top; let go still, it opens; let go in a set's slots, onto another
// card it swaps their pictures and goes back to its place; let go moving on the free table, it is thrown (slide).
import type { PointerEvent, RefObject } from 'react';
import { slide, type Pos } from './layout';

export interface DragContext {
  els: Map<string, HTMLElement>;
  pos: Map<string, Pos>;
  top: RefObject<number>;
  slots: boolean;
  setHeld: (id: string | null) => void;
  setTarget: (id: string | null) => void;
  open: (id: string) => void;
  swap: (a: string, b: string) => void;
  home: (id: string) => Pos;
  bounds: () => { x: number; y: number };
}

/** A card put where its position says (the compositor only: a transform). */
export function placeCard(els: Map<string, HTMLElement>, pos: Map<string, Pos>, id: string) {
  const el = els.get(id),
    p = pos.get(id);
  if (!el || !p) return;
  el.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`;
  el.style.zIndex = String(p.z);
}

export function drag(e: PointerEvent<HTMLElement>, id: string, c: DragContext) {
  if (e.button !== 0) return;
  const el = e.currentTarget,
    p = c.pos.get(id);
  if (!p) return c.open(id); // not laid out yet (no size): a plain click
  el.setPointerCapture(e.pointerId);
  const start = { x: e.clientX, y: e.clientY, px: p.x, py: p.y, r0: p.r };
  let moved = false,
    vx = 0,
    vy = 0,
    lean = 0,
    last = { x: e.clientX, y: e.clientY, t: performance.now() },
    over: string | null = null;
  p.z = ++c.top.current;
  placeCard(c.els, c.pos, id);
  const move = (ev: globalThis.PointerEvent) => {
    const dx = ev.clientX - start.x,
      dy = ev.clientY - start.y;
    if (!moved && Math.hypot(dx, dy) < 5) return;
    if (!moved) {
      moved = true;
      c.setHeld(id);
    }
    const t = performance.now(),
      dt = Math.max(8, t - last.t);
    vx = vx * 0.6 + ((ev.clientX - last.x) / dt) * 0.4;
    vy = vy * 0.6 + ((ev.clientY - last.y) / dt) * 0.4;
    last = { x: ev.clientX, y: ev.clientY, t };
    lean = lean * 0.75 + Math.max(-14, Math.min(14, vx * 9)) * 0.25;
    Object.assign(p, { x: start.px + dx, y: start.py + dy, r: start.r0 + lean });
    placeCard(c.els, c.pos, id);
    if (!c.slots) return;
    const b = el.getBoundingClientRect(),
      cx = b.left + b.width / 2,
      cy = b.top + b.height / 2;
    over = null;
    for (const [oid, oel] of c.els) {
      const r = oel.getBoundingClientRect();
      if (oid !== id && cx > r.left && cx < r.right && cy > r.top && cy < r.bottom) over = oid;
    }
    c.setTarget(over);
  };
  const up = () => {
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerup', up);
    el.removeEventListener('pointercancel', up);
    c.setHeld(null);
    if (!moved) return c.open(id);
    if (c.slots) {
      if (over) c.swap(id, over);
      c.setTarget(null);
      Object.assign(p, c.home(id), { z: p.z });
      const item = c.els.get(id);
      item?.classList.add('is-settling');
      placeCard(c.els, c.pos, id);
      setTimeout(() => item?.classList.remove('is-settling'), 420);
      return;
    }
    let speed: { x: number; y: number } | null = { x: vx * 16, y: vy * 16 };
    const max = c.bounds(),
      rest = Math.max(-10, Math.min(10, lean * 0.5));
    const step = () => {
      speed = slide(p, speed!, max, rest);
      placeCard(c.els, c.pos, id);
      if (speed) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
}
