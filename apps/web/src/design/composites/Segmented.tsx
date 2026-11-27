// A choice among a few, side by side, joined (`.seg-group` of `.seg`, the chosen one `.on`): a poll's kind of answer…
// A group of toggle buttons (role group, each option a button with aria-pressed: the polls' e2e read them), controlled
// by its parent: a click or an arrow key gives the option's value to `onChange`; the arrows skip the disabled options
// and go round the ends, Home and End reach the first and the last; only the chosen option is in the Tab order.
// Props: `options` ({ value, label, title?, disabled?, and any `data-*` attribute, set on its button: the e2e read
// them }), `value`, `onChange(value)`, `label` (what is chosen, for screen readers), `size` (`xs`: small values side by
// side; `md`, the default; `lg`: a form's main choice, wider and bold), `wrap` (the options go to the next line when
// the row is full), `fill` (the group takes the width of its row, its options share it equally: a form's main
// choice), `className` (placement). CSS custom properties: none.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { onArrowKey, tabStop } from './arrows';

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  title?: string;
  disabled?: boolean;
} & { [data: `data-${string}`]: string | number | undefined };
export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What is chosen, for screen readers. */
  label?: string;
  size?: 'xs' | 'md' | 'lg';
  /** The options wrap to the next line when the row is full. */
  wrap?: boolean;
  /** The group takes its row's width, the options share it equally. */
  fill?: boolean;
  className?: string;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  wrap,
  fill,
  className,
}: SegmentedProps<T>) {
  const disabled = options.map(o => !!o.disabled),
    chosen = options.findIndex(o => o.value === value),
    stop = tabStop(chosen, disabled);
  return (
    <span
      className={cls('seg-group', size !== 'md' && size, wrap && 'wrap', fill && 'fill', className)}
      role="group"
      aria-label={label}
      onKeyDown={e => onArrowKey(e, '.seg', chosen, disabled, i => onChange(options[i]!.value))}
    >
      {options.map(({ value: v, label: text, title, disabled: off, ...data }, i) => (
        <button
          key={v}
          type="button"
          className={cls('seg', v === value && 'on')}
          title={title}
          aria-pressed={v === value}
          tabIndex={i === stop ? 0 : -1}
          disabled={off}
          {...data}
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </span>
  );
}
