// ColorPicker's parts (ColorPicker.tsx; inside the library only): the square of saturation and value, and a slider
// (the hue, the opacity). Each one is a `role="slider"` in the Tab order, named and saying its value; the pointer sets
// it (pressed, dragged: the element keeps the pointer), the arrows move it a step, Shift a big step (PageUp / PageDown
// too), Home and End go to its ends.
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react';
import { cls } from '../cls';

const unit = (n: number) => Math.min(1, Math.max(0, n));

/** The handlers giving the point under a pressed pointer, 0 → 1 across the element and down it. */
function drag(set: (x: number, y: number) => void) {
  const at = (e: PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    set(r.width ? unit((e.clientX - r.left) / r.width) : 0, r.height ? unit((e.clientY - r.top) / r.height) : 0);
  };
  return {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.focus();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      at(e);
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) at(e);
    },
  };
}

/** A key's move: [across, down] in steps (a big step with Shift), or an end; null: not ours. */
function keyMove(e: KeyboardEvent): { dx: number; dy: number; end?: 0 | 1 } | null {
  const k = e.shiftKey ? 10 : 1;
  switch (e.key) {
    case 'ArrowRight':
      return { dx: k, dy: 0 };
    case 'ArrowLeft':
      return { dx: -k, dy: 0 };
    case 'ArrowUp':
      return { dx: 0, dy: k };
    case 'ArrowDown':
      return { dx: 0, dy: -k };
    case 'PageUp':
      return { dx: 0, dy: 10 };
    case 'PageDown':
      return { dx: 0, dy: -10 };
    case 'Home':
      return { dx: 0, dy: 0, end: 0 };
    case 'End':
      return { dx: 0, dy: 0, end: 1 };
  }
  return null;
}

export interface PlaneProps {
  /** Saturation and value, 0 → 1. */
  s: number;
  v: number;
  onPick: (s: number, v: number) => void;
}

/** The square: saturation across (a step 1 %), value up (1 %); its colours from the hue (--cp-hue, set above it). */
export function Plane({ s, v, onPick }: PlaneProps) {
  const pct = (n: number) => Math.round(n * 100);
  const key = (e: KeyboardEvent) => {
    const m = keyMove(e);
    if (!m || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (m.end !== undefined) onPick(m.end, v);
    else onPick(unit(s + m.dx / 100), unit(v + m.dy / 100));
  };
  return (
    <div
      className="color-picker-plane"
      role="slider"
      tabIndex={0}
      aria-label="Saturation et luminosité"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct(s)}
      aria-valuetext={`Saturation ${pct(s)} %, luminosité ${pct(v)} %`}
      onKeyDown={key}
      {...drag((x, y) => onPick(x, 1 - y))}
    >
      <span className="color-picker-knob" />
    </div>
  );
}

export interface SliderProps {
  label: string;
  /** Its value, 0 → max (a step is 1, a big step 10). */
  value: number;
  max: number;
  text: string;
  onPick: (value: number) => void;
  className: string;
  style?: CSSProperties;
}

/** A slider across (the hue, the opacity): its track and knob drawn by its class (color-picker.css). */
export function Slider({ label, value, max, text, onPick, className, style }: SliderProps) {
  const key = (e: KeyboardEvent) => {
    const m = keyMove(e);
    if (!m || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    onPick(m.end !== undefined ? m.end * max : Math.min(max, Math.max(0, value + m.dx + m.dy)));
  };
  return (
    <div
      className={cls('color-picker-slider', className)}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.round(value)}
      aria-valuetext={text}
      style={style}
      onKeyDown={key}
      {...drag(x => onPick(x * max))}
    >
      <span className="color-picker-knob" />
    </div>
  );
}
