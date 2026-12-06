// The desire in crowns (openspec add-proposals-app, ui-library « Couronnes d'envie »): five crowns (the `crown` icon's
// shape, filled), each empty, half or full: a value of 0 to 10, a step of one being half a crown. A `role="slider"`.
// The pointer: the left half of a crown gives its half, the right half the whole crown, a gap the crown before it full;
// pressed and dragged, the value follows by half crowns with a bubble « 7/10 » above it and is given ONCE, on release
// (only if it changed); dragged left past the first crown: 0; a press beside the crowns does nothing. A mouse over it
// shows, pale, what a click would give. `touch-action: pan-y`: a vertical move scrolls, a horizontal one rates. The
// keys (crown-scale.ts): ← ↓ −1, → ↑ +1, Page ±2, Début 0, Fin 10, a digit; the value shown at once (its bubble) and
// given 0.7 s after the last key, at Entrée or when the focus leaves; Échap takes it back. `others` (the others'
// average, 0–10, continuous): the same crowns filled in faded gold up to it and a fine line where it ends, visible in
// my own full crowns too. The owner shows a given value at once (`value`), and puts the old one back on a refusal.
// Props: value (null: not rated yet), onChange, label (the slider's name), others, size (`md`, `lg`), disabled
// (greyed, still in the keyboard's order for its tooltip: `data-tip`), className, the div's attributes (its pointer
// and key handlers are its own; an `onBlur` is called too).
// CSS: crown-rating.css; its custom properties --crown-rating-size and --crown-rating-gap (a crown and the space
// between two), --crown-rating-faded (the others' gold).
import {
  useEffect,
  useEffectEvent,
  useId,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { cls, cssVars } from '../cls';
import {
  CROWNS,
  RATING_MAX,
  crownFill,
  fillEdge,
  keyedValue,
  markAt,
  ratingText,
  valueAt,
  type CrownSpan,
} from './crown-scale';

export interface CrownRatingProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'children'> {
  value: number | null;
  onChange: (value: number) => void;
  label: string;
  others?: number | null;
  size?: 'md' | 'lg';
  disabled?: boolean;
}

const SHAPE = 'M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z'; // the `crown` icon (icons.tsx)
const PAUSE = 700; // ms after the last key before a typed value is given

/** One crown: its empty shape, the others' faded gold up to `faded`, mine up to `fill` (both 0–1), its outline. */
function Crown({ fill, faded, pale }: { fill: number; faded: number; pale: boolean }) {
  const id = useId();
  const clip = (name: string, f: number) => (
    <clipPath id={`${id}${name}`}>
      <rect width={24 * fillEdge(f)} height="24" />
    </clipPath>
  );
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        {clip('o', faded)}
        {clip('m', fill)}
      </defs>
      <path d={SHAPE} className="crown-rating-base" />
      {faded > 0 && <path d={SHAPE} className="crown-rating-faded" clipPath={`url(#${id}o)`} />}
      {fill > 0 && <path d={SHAPE} className={cls('crown-rating-fill', pale && 'is-pale')} clipPath={`url(#${id}m)`} />}
      <path d={SHAPE} className={cls('crown-rating-line', fill > 0 && 'is-on')} />
    </svg>
  );
}

/** The crowns' boxes under the slider, from left to right. */
const spans = (root: HTMLElement): CrownSpan[] =>
  [...root.children].filter(c => c.classList.contains('crown-rating-cell')).map(c => c.getBoundingClientRect());

export function CrownRating({
  value,
  onChange,
  label,
  others = null,
  size = 'md',
  disabled = false,
  className,
  style,
  onBlur,
  ...rest
}: CrownRatingProps) {
  const [drag, setDrag] = useState<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const [typed, setTyped] = useState<{ value: number } | null>(null); // a new object per key: the pause starts again
  const give = (v: number) => {
    if (v !== value) onChange(v);
  };
  const giveTyped = useEffectEvent(() => {
    if (typed) give(typed.value);
    setTyped(null);
  });
  useEffect(() => {
    if (!typed) return;
    const t = setTimeout(giveTyped, PAUSE);
    return () => clearTimeout(t);
  }, [typed]);

  const now = drag ?? typed?.value ?? value; // the value as it stands (what a screen reader hears)
  const pale = drag === null && !typed && hover !== null && hover !== value;
  const shown = (pale ? hover : now) ?? 0;

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    const v = valueAt(e.clientX, spans(e.currentTarget), false);
    if (v === null) return; // beside the crowns: 0 is a drag
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setTyped(null);
    setDrag(v);
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (drag !== null) setDrag(valueAt(e.clientX, spans(e.currentTarget), true));
    else if (!disabled && e.pointerType === 'mouse') setHover(valueAt(e.clientX, spans(e.currentTarget), false));
  };
  const up = () => {
    if (drag === null) return;
    give(drag);
    setDrag(null);
  };
  const key = (e: KeyboardEvent) => {
    if (disabled || e.altKey || e.ctrlKey || e.metaKey) return;
    if (typed && (e.key === 'Enter' || e.key === 'Escape')) {
      e.preventDefault(); // Échap taken here: the window around stays open
      if (e.key === 'Enter') give(typed.value);
      return setTyped(null);
    }
    const next = keyedValue(e.key, now ?? 0);
    if (next === null) return;
    e.preventDefault();
    setTyped({ value: next });
  };

  const bubble = drag !== null || typed ? markAt(shown) : null;
  const mark = others === null ? null : markAt(others);
  return (
    <div
      {...rest}
      className={cls('crown-rating', size === 'lg' && 'is-lg', className)}
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={RATING_MAX}
      aria-valuenow={now ?? undefined}
      aria-valuetext={ratingText(now, others)}
      aria-disabled={disabled || undefined}
      data-drag={drag !== null || undefined}
      style={cssVars({ 'others-i': mark?.i, 'others-x': mark?.x }, style)}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={() => setDrag(null)}
      onLostPointerCapture={() => setDrag(null)}
      onPointerLeave={() => setHover(null)}
      onKeyDown={key}
      onBlur={e => {
        if (typed) give(typed.value);
        setTyped(null);
        onBlur?.(e);
      }}
    >
      {Array.from({ length: CROWNS }, (_, i) => (
        <span key={i} className="crown-rating-cell">
          <Crown fill={crownFill(shown, i)} faded={others === null ? 0 : crownFill(others, i)} pale={pale} />
        </span>
      ))}
      {mark && <span className="crown-rating-others" aria-hidden="true" />}
      {bubble && (
        <span
          className="crown-rating-bubble"
          aria-hidden="true"
          style={cssVars({ 'at-i': bubble.i, 'at-x': bubble.x })}
        >
          {`${shown}/${RATING_MAX}`}
        </span>
      )}
    </div>
  );
}
