// A small label (`.tag`), for a status, a role, a count of things, a value.
// Props: `tone` — `accent` (filled, the default: « Actuel »), `soft` (accent tint), `neutral` (grey), `ok`, `danger`,
// `wait` (amber: « En attente »), `insecure` (red with its icon), `custom` (the colours come from the CSS custom
// properties below, set by the feature on its own class); `size` — `xs`, `sm` (the default), `md`; `round` (a circle or
// a pill of equal sides, for one character or a number); `mono` (tabular figures in a monospace face: a key, a score);
// `icon` before the text (12 px, centred on the text's line: `.has-icon`); the other attributes go to the <span>.
// CSS custom properties (set on the feature's own class): `--badge-bg`, `--badge-fg` (tone `custom`: its colours); at
// size `sm`, its geometry: `--badge-pad`, `--badge-text`, `--badge-weight`, `--badge-ring` (an outline: the Poll's ×2 on
// an answer's corner); at any size, `--badge-radius` (the pill's: a long value on several lines). The historical class
// `.tag` stays (features use it).
import type { ComponentProps } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from './Icon';

export type BadgeTone = 'accent' | 'soft' | 'neutral' | 'ok' | 'danger' | 'wait' | 'insecure' | 'custom';
export type BadgeSize = 'xs' | 'sm' | 'md';
export type BadgeProps = ComponentProps<'span'> & {
  tone?: BadgeTone;
  size?: BadgeSize;
  round?: boolean;
  mono?: boolean;
  icon?: IconName;
};

export function Badge({ tone = 'accent', size = 'sm', round, mono, icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cls(
        'tag',
        tone !== 'accent' && tone,
        size !== 'sm' && size,
        round && 'round',
        mono && 'mono',
        icon && 'has-icon',
        className,
      )}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </span>
  );
}
