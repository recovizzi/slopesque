// The length of an evolution's passage, in seconds or in frames (spec « Évolution : faire évoluer un calque »,
// « enchaîner »; proposal decision 25, choice 33): « Ajouter des images » and « Enchaîner une évolution » ask it in a
// UnitInput whose unit « s » ⇄ « images » switches with a click, the value converted at the rate (2 s at 10 per
// second: 20 images; frames whole, seconds to two decimals, clamped within the window's limits), the rate said beside
// it (« 10 images/s »). `useLength` keeps the text and the unit; `LengthField` draws them.
import { framesIn, lengthFrames, switchLength, type LengthUnit } from '@slopesque/draw';
import { useState } from 'react';
import { Field, UnitInput } from '../../../../design';

const UNITS: readonly { value: LengthUnit; label: string }[] = [
  { value: 's', label: 's' },
  { value: 'frames', label: 'images' },
];

/** A number in French (« 0,4 »). */
export const frenchNumber = (n: number) => String(n).replace('.', ',');
/** « 10 images/s », « 12,5 images/s ». */
export const rateWords = (fps: number) => `${frenchNumber(fps)} images/s`;
/** The number written (a comma or a point; NaN: none). */
const read = (text: string) => (text.trim() ? Number(text.trim().replace(',', '.')) : Number.NaN);

export interface Length {
  text: string;
  unit: LengthUnit;
  /** The number written, in its unit (NaN: none). */
  value: number;
  /** Its whole frames at `fps` (NaN: none). */
  frames: (fps: number) => number;
  write: (text: string) => void;
  /** The unit switched, the value converted at `fps` and clamped within [min, max] frames. */
  switchTo: (unit: LengthUnit, fps: number, limits: { min: number; max: number }) => void;
}

export function useLength(start: { value: number; unit: LengthUnit }): Length {
  const [text, write] = useState(frenchNumber(start.value));
  const [unit, setUnit] = useState(start.unit);
  const value = read(text);
  return {
    text,
    unit,
    value,
    frames: fps => (Number.isFinite(value) ? lengthFrames(value, unit, fps) : Number.NaN),
    write,
    switchTo: (to, fps, limits) => {
      write(frenchNumber(switchLength(value, unit, to, fps, limits)));
      setUnit(to);
    },
  };
}

/** The bounds of `limits` (frames) said in the length's unit: « De 2 à 90 images », « De 0,1 à 10 s ». */
export function lengthBounds(unit: LengthUnit, fps: number, { min, max }: { min: number; max: number }) {
  const said = (n: number) => frenchNumber(framesIn(n, unit, fps));
  return `De ${said(min)} à ${said(max)} ${unit === 's' ? 's' : 'images'}`;
}

export function LengthField({
  label,
  length,
  fps,
  limits,
  error,
}: {
  label: string;
  length: Length;
  fps: number;
  limits: { min: number; max: number };
  error: string | null;
}) {
  return (
    <Field as="div" label={label} error={error}>
      <UnitInput
        aria-label={label}
        inputMode={length.unit === 's' ? 'decimal' : 'numeric'}
        value={length.text}
        onChange={length.write}
        units={UNITS}
        unit={length.unit}
        onUnit={u => length.switchTo(u, fps, limits)}
        aside={rateWords(fps)}
        autoFocus
        onFocus={e => e.currentTarget.select()}
      />
    </Field>
  );
}
