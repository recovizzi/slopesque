// The gestures read from the page (spec T-041): Pointer Events only (mouse, touch, pen), the pointer captured from
// its press, `touch-action: none` on the canvas; the wheel; the keys on the element the host gives (the reader's
// window, the preview's frame: never the whole studio). Each becomes an event of the interaction machine, with what
// lies under the pointer.
import type { Hit, InputEvent, PointerKind } from '../interaction/interaction-machine.js';

export interface InputHost {
  /** What is under a point of the canvas (CSS pixels). */
  hit(x: number, y: number): Hit;
  /** The time of the engine's clock (virtual in test mode). */
  now(): number;
  send(e: InputEvent): void;
}

const KEYS: Readonly<Record<string, 'next' | 'prev' | 'zoomIn' | 'zoomOut'>> = {
  ArrowRight: 'next',
  PageDown: 'next',
  ' ': 'next',
  ArrowLeft: 'prev',
  PageUp: 'prev',
  '+': 'zoomIn',
  '=': 'zoomIn',
  '-': 'zoomOut',
  '−': 'zoomOut',
};

const kind = (e: PointerEvent): PointerKind =>
  e.pointerType === 'touch' ? 'touch' : e.pointerType === 'pen' ? 'pen' : 'mouse';

/** Listens on the canvas (and the keys' element); returns the way to stop. */
export function bindInput(canvas: HTMLCanvasElement, keys: HTMLElement | Window | null, host: InputHost): () => void {
  canvas.style.touchAction = 'none';
  const at = (e: { clientX: number; clientY: number }) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    const p = at(e);
    canvas.setPointerCapture(e.pointerId);
    host.send({
      type: 'down',
      id: e.pointerId,
      pointer: kind(e),
      x: p.x,
      y: p.y,
      t: host.now(),
      hit: host.hit(p.x, p.y),
    });
  };
  const move = (e: PointerEvent) => {
    const p = at(e);
    host.send({
      type: 'move',
      id: e.pointerId,
      x: p.x,
      y: p.y,
      t: host.now(),
      hit: host.hit(p.x, p.y),
      buttons: e.buttons !== 0,
    });
  };
  const up = (e: PointerEvent) => {
    const p = at(e);
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
    host.send({ type: 'up', id: e.pointerId, x: p.x, y: p.y, t: host.now() });
  };
  const cancel = (e: PointerEvent) => host.send({ type: 'cancel', id: e.pointerId });
  const leave = () => host.send({ type: 'leave' });
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    const p = at(e);
    const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    host.send({ type: 'wheel', x: p.x, y: p.y, deltaY: dy });
  };
  const key = (e: Event) => {
    const k = e as KeyboardEvent;
    if (k.ctrlKey || k.metaKey || k.altKey) return;
    const name = KEYS[k.key];
    if (!name) return;
    e.preventDefault();
    host.send({ type: 'key', key: name });
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('pointerleave', leave);
  canvas.addEventListener('wheel', wheel, { passive: false });
  keys?.addEventListener('keydown', key);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', cancel);
    canvas.removeEventListener('pointerleave', leave);
    canvas.removeEventListener('wheel', wheel);
    keys?.removeEventListener('keydown', key);
  };
}
