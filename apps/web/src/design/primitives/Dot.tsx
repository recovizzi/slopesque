// A coloured dot that marks a player (in lists, before a name). Props: `color` (any CSS colour, usually `colorOf(hue)`),
// `size` (`sm` 10 px, the default; `xs` 8 px; `md` 12 px), `className`; the other attributes go to the <span>.
// CSS custom properties: `--c` (set from `color`). Class: `.dot`. Historical: it carries a right margin (to remove with
// the migration of its lists to PlayerRow).
import type { ComponentProps } from 'react';
import { cls, cssVars } from '../cls';

export type DotProps = Omit<ComponentProps<'span'>, 'color'> & { color: string; size?: 'xs' | 'sm' | 'md' };

export function Dot({ color, size = 'sm', className, style, ...rest }: DotProps) {
  return (
    <span className={cls('dot', size !== 'sm' && size, className)} style={cssVars({ c: color }, style)} {...rest} />
  );
}
