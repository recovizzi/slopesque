// A checkbox and its label, clickable as a whole (`.check`); without a label, the box alone (its name in
// `aria-label`: a row of a list). `onChange` gets the new state.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';

export type CheckboxProps = Omit<ComponentProps<'input'>, 'type' | 'onChange'> & {
  label?: ReactNode;
  onChange?: (checked: boolean) => void;
};

export function Checkbox({ label, onChange, className, ...rest }: CheckboxProps) {
  const box = (
    <input
      type="checkbox"
      className={label == null ? className : undefined}
      {...rest}
      onChange={e => onChange?.(e.target.checked)}
    />
  );
  if (label == null) return box;
  return (
    <label className={cls('check', className)}>
      {box}
      <span>{label}</span>
    </label>
  );
}
