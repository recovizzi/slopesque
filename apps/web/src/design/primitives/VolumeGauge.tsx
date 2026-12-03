// A volume (openspec add-sound-player, ui-library « Jauge de volume »): one line, the level from its start (the bottom,
// or the left) in the text's colour, the rest grey, no knob; its value shown (above it, or after it: « 70 % »), in red
// while `muted` (the level dimmed). A `role="slider"` from 0 to 100: a click or a drag sets it, the wheel over it moves
// it a step per notch (a trackpad's fine moves add up to one), the keys too (↑ → +step, ↓ ← -step, Page ±10, Début 0,
// Fin 100). The whole gauge is its hit area: the line grows when the pointer comes onto it (as ScrollArea's thumb), while
// dragged and focused. `onChange` gets a whole number; the owner decides what it means (a new volume unmutes).
// Props: value, onChange, label, muted, orientation (`vertical` default, `horizontal`), step (5), className, the div's
// attributes. CSS: volume-gauge.css; its custom properties --gauge-length (a vertical gauge's height), --gauge-size and
// --gauge-grown (the line's thickness, at rest and near the pointer).
import {
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { cls } from '../cls';

export interface VolumeGaugeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  value: number;
  onChange: (value: number) => void;
  label: string;
  muted?: boolean;
  orientation?: 'vertical' | 'horizontal';
  step?: number;
}

const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)));
const NOTCH = 50; // a mouse wheel's notch, in pixels (and what a trackpad's moves add up to)
const KEYS: Record<string, (v: number, step: number) => number> = {
  ArrowUp: (v, s) => v + s,
  ArrowRight: (v, s) => v + s,
  ArrowDown: (v, s) => v - s,
  ArrowLeft: (v, s) => v - s,
  PageUp: v => v + 10,
  PageDown: v => v - 10,
  Home: () => 0,
  End: () => 100,
};

/** The wheel's steps for one event: a notch (in lines or pages, or a big move in pixels) is one; a trackpad's fine
 *  moves in pixels are added up in `acc` until they make one. Up (or right) is +1. */
export function wheelSteps(e: { deltaX: number; deltaY: number; deltaMode: number }, acc: { v: number }): number {
  const amount = e.deltaY !== 0 ? -e.deltaY : e.deltaX;
  if (e.deltaMode !== 0 || Math.abs(amount) >= NOTCH) {
    acc.v = 0;
    return Math.sign(amount);
  }
  acc.v += amount;
  if (Math.abs(acc.v) < NOTCH) return 0;
  const s = Math.sign(acc.v);
  acc.v = 0;
  return s;
}

export function VolumeGauge({
  value,
  onChange,
  label,
  muted = false,
  orientation = 'vertical',
  step = 5,
  className,
  style,
  ...rest
}: VolumeGaugeProps) {
  const root = useRef<HTMLDivElement>(null),
    track = useRef<HTMLSpanElement>(null),
    pending = useRef<number | null>(null); // a value sent but not yet back as `value`
  const [drag, setDrag] = useState(false);
  const v = clamp(value);
  useLayoutEffect(() => {
    pending.current = null;
  }, [v]);
  const send = (next: number) => {
    const n = clamp(next);
    pending.current = n;
    onChange(n);
  };
  const nudge = useEffectEvent((steps: number) => send((pending.current ?? v) + steps * step));
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const acc = { v: 0 };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); // the page under it does not scroll
      const s = wheelSteps(e, acc);
      if (s) nudge(s);
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  const at = (e: PointerEvent) => {
    const r = track.current?.getBoundingClientRect();
    if (!r || !r.width || !r.height) return v;
    const share = orientation === 'vertical' ? (r.bottom - e.clientY) / r.height : (e.clientX - r.left) / r.width;
    return clamp(share * 100);
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.focus();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag(true);
    send(at(e));
  };
  const move = (e: PointerEvent) => {
    if (drag) send(at(e));
  };
  const key = (e: KeyboardEvent) => {
    const f = KEYS[e.key];
    if (!f || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    send(f(pending.current ?? v, step));
  };
  const shown = orientation === 'vertical' ? String(v) : `${v} %`;
  return (
    <div
      ref={root}
      className={cls('volume-gauge', orientation, muted && 'is-muted', className)}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-orientation={orientation}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={v}
      aria-valuetext={muted ? `${v} %, son coupé` : `${v} %`}
      data-drag={drag || undefined}
      style={{ ...style, '--v': v / 100 } as CSSProperties}
      onKeyDown={key}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={() => setDrag(false)}
      onLostPointerCapture={() => setDrag(false)}
      {...rest}
    >
      <span className="volume-gauge-value">{shown}</span>
      <span ref={track} className="volume-gauge-track">
        <span className="volume-gauge-level" />
      </span>
    </div>
  );
}
