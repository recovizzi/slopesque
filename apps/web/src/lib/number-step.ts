// A number brought onto a grid: the numbers `min`, `min + step`, `min + 2 × step`… up to `max` (a stepper's value, a
// page count that must be even, a line spacing by hundredths), at the decimals of `step` (never 1.2000000000000002).
// Written in French (« 1,15 »). Pure: the rule of design/composites/NumberStepper.tsx.

export interface StepRule {
  min: number;
  /** Absent: no upper bound. */
  max?: number;
  step: number;
}

/** Why a typed number was changed: left alone, brought back to a bound, or rounded to the grid. */
export type SnapReason = 'none' | 'min' | 'max' | 'step';

/** The number of the grid nearest to `n` (halves go up), within the bounds; `reason` says what moved it. A `max` off
 *  the grid is lowered to the last number of the grid under it. */
export function snapToStep(n: number, { min, max, step }: StepRule): { value: number; reason: SnapReason } {
  const at = (k: number) => Number((min + k * step).toFixed(decimalsOf(step)));
  if (n < min) return { value: min, reason: 'min' };
  const top = max === undefined ? Infinity : at(Math.floor((max - min) / step + 1e-9));
  if (n > top) return { value: top, reason: n > (max ?? Infinity) ? 'max' : 'step' };
  const value = Math.min(top, at(Math.round((n - min) / step)));
  return { value, reason: Math.abs(value - n) < 1e-9 ? 'none' : 'step' }; // a sum's noise is no rounding
}

/** The decimals a step has (0.05: 2). */
function decimalsOf(step: number): number {
  const [, part = ''] = String(step).split('.');
  return part.length;
}

/** A number as French writes it, without grouping (« 1,15 », « 1200 »). */
export const frNumber = (n: number) => n.toLocaleString('fr-FR', { maximumFractionDigits: 6, useGrouping: false });

/** The text of the sentence that says a number was changed (« Arrondi au nombre pair. »); '' when it was not. */
export function snapSentence(reason: SnapReason, value: number, { step }: StepRule): string {
  if (reason === 'none') return '';
  if (reason === 'step') return step === 2 ? 'Arrondi au nombre pair.' : `Arrondi au multiple de ${frNumber(step)}.`;
  return reason === 'min' ? `Ramené au minimum : ${frNumber(value)}.` : `Ramené au maximum : ${frNumber(value)}.`;
}
