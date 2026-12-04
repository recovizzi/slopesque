// Pieces of the tools' options bars, shared so that every bar reads the same: a labelled slider with its value, and a
// choice among icons — the glass Segmented, or in a compact bar (a narrow panel) one button showing the choice that
// opens the list —, and the « ⋯ » that keeps a tool's secondary options out of a compact bar.
import { useState, type ReactNode } from 'react';
import { Glass, Icon, IconButton, Menu, MenuItem, Popover, Range, Segmented, type IconName } from '../../../../design';

/** What every tool's `Options` gets from the bar. */
export interface OptionsProps {
  /** A narrow panel: the bar shares its row with the layers' pill, keep it short (no labels, choices in a menu). */
  compact: boolean;
}

export function OptionSlider({
  label,
  value,
  min,
  max,
  unit = '',
  compact,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit?: string;
  compact: boolean;
  onChange(n: number): void;
}) {
  return (
    <label className="draw-option">
      {!compact && <span className="draw-option-label">{label}</span>}
      <Range min={min} max={max} value={value} onChange={onChange} aria-label={label} />
      <span className="draw-option-value">
        {value}
        {unit}
      </span>
    </label>
  );
}

export interface IconChoice<T extends string> {
  value: T;
  icon: IconName;
  label: string;
}

export function OptionChoice<T extends string>({
  label,
  value,
  choices,
  compact,
  onChange,
}: {
  label: string;
  value: T;
  choices: readonly IconChoice<T>[];
  compact: boolean;
  onChange(v: T): void;
}) {
  const [open, setOpen] = useState(false);
  const chosen = choices.find(c => c.value === value) ?? choices[0];
  if (!compact)
    return (
      <Segmented
        tone="glass"
        label={label}
        value={value}
        onChange={onChange}
        options={choices.map(c => ({ value: c.value, title: c.label, label: <Icon name={c.icon} /> }))}
      />
    );
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      trigger={
        <IconButton
          icon={chosen.icon}
          tone="glass"
          label={`${label} : ${chosen.label}`}
          tip
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Menu side="top" label={label} className="draw-choice-menu">
        {choices.map(c => (
          <MenuItem
            key={c.value}
            icon={c.icon}
            checked={c.value === value}
            onClick={() => {
              onChange(c.value);
              setOpen(false);
            }}
          >
            {c.label}
          </MenuItem>
        ))}
      </Menu>
    </Popover>
  );
}

/** A tool's secondary options: laid out in the bar as they are; in a compact bar (a narrow panel), behind a « ⋯ » that
 *  opens them in a panel above it, with their labels (`children` gets the `compact` the controls are drawn with). */
export function OptionsMore({ compact, children }: { compact: boolean; children(compact: boolean): ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!compact) return children(false);
  return (
    <Popover
      open={open}
      onClose={() => setOpen(false)}
      className="draw-options-more"
      trigger={
        <IconButton
          icon="more"
          tone="glass"
          label="Autres réglages"
          tip
          aria-haspopup="true"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        />
      }
    >
      <Glass className="draw-options-panel" role="group" aria-label="Autres réglages">
        {children(false)}
      </Glass>
    </Popover>
  );
}
