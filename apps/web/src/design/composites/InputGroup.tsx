// A text field with a prefix fused to it (`.input-group`): the prefix (`addon`: a protocol, a unit, an icon) sits at the
// field's start at the same height, with no gap, sharing its border and its outer corners, so both read as one control.
// Props: `addon` (what the prefix holds), `tone` (`neutral`, the default, `ok` or `danger`: the prefix's colours), `addonLabel` (an icon-only prefix: its
// accessible name, with the tip `addonTitle`), `addonTitle`
// (its tip), `className` (the group's place), `children` (the TextInput, the one control). Sheet: input-group.css.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from '../primitives/Icon';

export interface InputGroupProps {
  /** null: no prefix (the field alone, in the same tree: it keeps its focus when a prefix comes). */
  addon: ReactNode;
  tone?: 'neutral' | 'ok' | 'danger';
  /** An icon before the prefix's text. */
  icon?: IconName;
  addonTitle?: string;
  /** An icon-only prefix (no text): its accessible name. */
  addonLabel?: string;
  className?: string;
  children: ReactNode;
}

export function InputGroup({
  addon,
  tone = 'neutral',
  icon,
  addonTitle,
  addonLabel,
  className,
  children,
}: InputGroupProps) {
  return (
    <div className={cls('input-group', className)}>
      {addon != null && (
        <span
          className={cls('input-addon', tone !== 'neutral' && tone)}
          title={addonTitle}
          {...(addonLabel ? { role: 'img', 'aria-label': addonLabel } : {})}
        >
          {icon && <Icon name={icon} />}
          {addon}
        </span>
      )}
      {children}
    </div>
  );
}
