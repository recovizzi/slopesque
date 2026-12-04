// An on/off switch (openspec add-draw-app, ui-library « Interrupteur »): a setting that takes effect at once. A
// `role="switch"` button (`aria-checked`) inside its label (`.switch`): a click on the label or the switch, Space (or
// Enter) turns it over and gives the new state to `onChange`; `disabled` greys it. Its thumb slides (still under
// « réduire les animations »).
// Props: checked, onChange, label, disabled, className (placement), the button's other attributes (`aria-describedby`…).
// CSS: switch.css; custom properties --switch-width and --switch-height (the track's size). Classes: `.switch`,
// `.switch-track`, `.switch-thumb`, `.switch-label`.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';

export type SwitchProps = Omit<ComponentProps<'button'>, 'onChange' | 'children' | 'role' | 'type'> & {
  checked: boolean;
  /** The new state (left out: a switch only shown, `disabled`). */
  onChange?: (checked: boolean) => void;
  label: ReactNode;
};

export function Switch({ checked, onChange, label, disabled, className, ...rest }: SwitchProps) {
  return (
    <label className={cls('switch', disabled && 'is-disabled', className)}>
      <button
        type="button"
        role="switch"
        className="switch-track"
        aria-checked={checked}
        disabled={disabled}
        {...rest}
        onClick={() => onChange?.(!checked)}
      >
        <span className="switch-thumb" />
      </button>
      <span className="switch-label">{label}</span>
    </label>
  );
}
