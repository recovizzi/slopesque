// A slider with its value beside it (`.slider`), the value being a button: a click swaps in a number field (focused,
// selected); Enter or leaving it commits the number, clamped to [min, max] and rounded to the step; Escape gives it up
// (the old value stays); something that is not a number is dropped. The value's box has the width of the widest value
// (`--slider-chars`) in both states, so nothing moves when it swaps. `compact`: no visible label (it is still the
// slider's accessible name). CSS custom properties: `--slider-chars`; `--slider-label-width` (the feature's, to line up several sliders' tracks). Classes: `.slider`, `.slider-label`,
// `.slider-value`, `.is-compact`, `.is-editing`.
import { useEffect, useRef, useState } from 'react';
import { cls, cssVars } from '../cls';
import { Pressable } from '../primitives/Pressable';
import { Range } from '../primitives/Range';
import { TextInput } from '../primitives/TextInput';

export interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Written after the value: « px », « % »… */
  unit?: string;
  disabled?: boolean;
  /** No visible label (a narrow bar); the slider keeps it as its name. */
  compact?: boolean;
  className?: string;
  onChange(value: number): void;
}

const decimals = (n: number) => (String(n).split('.')[1] ?? '').length;

/** The typed text as a value in [min, max] at the step's grid, or null when it is not a number. */
export function parseSliderValue(text: string, min: number, max: number, step: number): number | null {
  const n = Number(text.trim().replace(',', '.'));
  if (text.trim() === '' || !Number.isFinite(n)) return null;
  const snapped = min + Math.round((Math.min(max, Math.max(min, n)) - min) / step) * step;
  const rounded = +snapped.toFixed(Math.max(decimals(step), decimals(min)));
  return Math.min(max, Math.max(min, rounded));
}

export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  disabled,
  compact,
  className,
  onChange,
}: SliderProps) {
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const editing = draft !== null;
  useEffect(() => {
    if (!editing) return;
    input.current?.focus();
    input.current?.select();
  }, [editing]);
  const finish = (commit: boolean) => {
    const text = draft;
    setDraft(null);
    if (!commit || text === null) return;
    const v = parseSliderValue(text, min, max, step);
    if (v !== null && v !== value) onChange(v);
  };
  const chars = Math.max(`${min}${unit}`.length, `${max}${unit}`.length, `${value}${unit}`.length) + 1;
  return (
    <div
      className={cls('slider', compact && 'is-compact', editing && 'is-editing', className)}
      role="group"
      aria-label={label}
    >
      {!compact && <span className="slider-label">{label}</span>}
      <Range min={min} max={max} step={step} value={value} disabled={disabled} aria-label={label} onChange={onChange} />
      {editing ? (
        <TextInput
          ref={input}
          className="slider-value"
          style={cssVars({ 'slider-chars': chars })}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          aria-label={label}
          value={draft}
          onChange={e => setDraft(e.target.value)}
          onBlur={() => finish(true)}
          onKeyDown={e => {
            if (e.key === 'Enter') finish(true);
            else if (e.key === 'Escape') {
              e.stopPropagation();
              finish(false);
            }
          }}
        />
      ) : (
        <Pressable
          className="slider-value"
          style={cssVars({ 'slider-chars': chars })}
          disabled={disabled}
          title="Saisir la valeur"
          aria-label="Saisir la valeur"
          onClick={() => setDraft(String(value))}
        >
          {value}
          {unit}
        </Pressable>
      )}
    </div>
  );
}
