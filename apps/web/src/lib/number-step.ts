// A whole number brought onto a grid: the numbers `min`, `min + step`, `min + 2 × step`… up to `max` (a stepper's
// value, a page count that must be even). Pure: the rule of design/composites/NumberStepper.tsx.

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
  if (n < min) return { value: min, reason: 'min' };
  const top = max === undefined ? Infinity : min + Math.floor((max - min) / step) * step;
  if (n > top) return { value: top, reason: n > (max ?? Infinity) ? 'max' : 'step' };
  const value = Math.min(top, min + Math.round((n - min) / step) * step);
  return { value, reason: value === n ? 'none' : 'step' };
}

/** The text of the sentence that says a number was changed (« Arrondi au nombre pair. »); '' when it was not. */
export function snapSentence(reason: SnapReason, value: number, { step }: StepRule): string {
  if (reason === 'none') return '';
  if (reason === 'step') return step === 2 ? 'Arrondi au nombre pair.' : `Arrondi au multiple de ${step}.`;
  return reason === 'min' ? `Ramené au minimum : ${value}.` : `Ramené au maximum : ${value}.`;
}
