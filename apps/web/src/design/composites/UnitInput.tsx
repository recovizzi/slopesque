// A number field with its unit (`.unit-input`): the field, then its unit — a button that switches to the next of its
// `units` (two or more, round the end; its name says the unit and the next: « Unité : s — passer en images ») — and a
// short text beside them (`aside`: what the conversion goes by, « 10 images/s »). Controlled: the owner gets the text
// written (`onChange`) and the unit asked for (`onUnit`), and converts the value itself (Dessin: seconds ⇄ frames).
// In a Field as="div", the field named by `aria-label` (a label around it would add the unit and the text beside to
// its name); on a surface or on the glass (a Modal tone="glass": the glass's field).
// Props: value, onChange, units ({ value, label }), unit, onUnit, aside, className (placement), and the input's own
// attributes (inputMode, autoFocus, onFocus, aria-label…). Sheet: unit-input.css (no custom property).
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';
import { TextInput } from '../primitives/TextInput';

export interface UnitInputProps<U extends string> extends Omit<
  ComponentProps<'input'>,
  'value' | 'onChange' | 'className'
> {
  value: string;
  onChange: (text: string) => void;
  units: readonly { value: U; label: string }[];
  unit: U;
  /** The unit asked for by a click on the unit (the next one). */
  onUnit: (next: U) => void;
  /** Beside the unit: what the conversion goes by. */
  aside?: ReactNode;
  className?: string;
}

export function UnitInput<U extends string>({
  value,
  onChange,
  units,
  unit,
  onUnit,
  aside,
  className,
  ...input
}: UnitInputProps<U>) {
  const at = Math.max(
      0,
      units.findIndex(u => u.value === unit),
    ),
    here = units[at],
    next = units[(at + 1) % units.length];
  return (
    <span className={cls('unit-input', className)}>
      <TextInput {...input} value={value} onChange={e => onChange(e.currentTarget.value)} />
      <button
        type="button"
        className="unit-input-unit"
        aria-label={`Unité : ${here?.label} — passer en ${next?.label}`}
        title={`Passer en ${next?.label}`}
        disabled={units.length < 2}
        onClick={() => next && onUnit(next.value)}
      >
        {here?.label}
      </button>
      {aside != null && <span className="unit-input-aside">{aside}</span>}
    </span>
  );
}
