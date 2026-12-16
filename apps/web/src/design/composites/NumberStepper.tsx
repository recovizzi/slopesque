// A number field with « − » and « + » (`.number-stepper`, a spinbutton; whole numbers by default, a decimal `step` gives
// its decimals: a line spacing by 0,05), written in French (« 1,15 »): the number is typed, stepped by the
// buttons (out of the Tab order, as a spinbutton's) or by the keys — Up and Down one `step`, Page up and Page down ten,
// Home the minimum, End the maximum. The text typed is kept as it is until the field loses the focus (or Enter): then it
// is brought onto the grid of `min`, `min + step`… within `max` (lib/number-step.ts), given to the owner, and a sentence
// says what was changed (« Arrondi au nombre pair. », `role="status"`); text that is no number goes back to the value.
// Controlled: the owner holds the number (`value`, `onChange`). In a Field as="div", the field named by `aria-label`.
// Props: value, onChange, min (0), max (none), step (1; 2: even numbers; 0.05: hundredths by five), onEnter (Enter,
// once the number is settled: a field in a menu closes it), disabled, className (placement), and the input's own
// attributes (aria-label, id, onFocus…). Sheet: number-stepper.css (no custom property).
import { useState, type ComponentProps, type KeyboardEvent } from 'react';
import { frNumber, snapSentence, snapToStep } from '../../lib/number-step';
import { cls } from '../cls';
import { IconButton } from '../primitives/IconButton';
import { TextInput } from '../primitives/TextInput';

export interface NumberStepperProps extends Omit<
  ComponentProps<'input'>,
  'value' | 'onChange' | 'className' | 'min' | 'max' | 'step' | 'type' | 'role'
> {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  className?: string;
  /** Enter, once the number typed is settled. */
  onEnter?: () => void;
}

const PAGE = 10;
/** The number a text says (a comma is a point), null when it says none. */
const parse = (text: string) =>
  text.trim() === '' || !Number.isFinite(Number(text.replace(',', '.'))) ? null : Number(text.replace(',', '.'));

export function NumberStepper({
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  disabled,
  className,
  onEnter,
  onBlur,
  onKeyDown,
  ...input
}: NumberStepperProps) {
  const rule = { min, max, step };
  const [draft, setDraft] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const commit = (n: number) => {
    const { value: next, reason } = snapToStep(n, rule);
    setDraft(null);
    setNote(snapSentence(reason, next, rule));
    if (next !== value) onChange(next);
  };
  const settle = () => {
    if (draft === null) return;
    const n = parse(draft);
    if (n === null) {
      setDraft(null);
      setNote('');
    } else commit(n);
  };
  const move = (by: number) => commit((draft === null ? value : (parse(draft) ?? value)) + by);
  const keys: Record<string, () => void> = {
    ArrowUp: () => move(step),
    ArrowDown: () => move(-step),
    PageUp: () => move(step * PAGE),
    PageDown: () => move(-step * PAGE),
    Home: () => commit(min),
    ...(max === undefined ? {} : { End: () => commit(max) }),
    Enter: () => {
      settle();
      onEnter?.();
    },
  };
  const press = (e: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(e);
    const act = keys[e.key];
    if (!act || e.defaultPrevented) return;
    e.preventDefault();
    act();
  };
  return (
    <span className={cls('number-stepper', className)}>
      <span className="number-stepper-row">
        <IconButton
          icon="minus"
          label="Diminuer"
          tabIndex={-1}
          disabled={disabled || value <= min}
          onClick={() => move(-step)}
        />
        <TextInput
          {...input}
          role="spinbutton"
          inputMode="numeric"
          autoComplete="off"
          disabled={disabled}
          value={draft ?? frNumber(value)}
          aria-valuenow={value}
          aria-valuemin={min}
          aria-valuemax={max}
          onChange={e => {
            setDraft(e.currentTarget.value);
            setNote('');
          }}
          onBlur={e => {
            settle();
            onBlur?.(e);
          }}
          onKeyDown={press}
        />
        <IconButton
          icon="plus"
          label="Augmenter"
          tabIndex={-1}
          disabled={disabled || (max !== undefined && value >= max)}
          onClick={() => move(step)}
        />
      </span>
      <span className="number-stepper-note" role="status">
        {note}
      </span>
    </span>
  );
}
