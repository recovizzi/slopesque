// The host's crown (and the biggest bank's at the Hold'em): one piece in place of the copies each feature made.
// Props: `label` (what it says, « Hôte » by default; also its tooltip), `glyph` — `icon` (the line icon, the default)
// or `emoji` (👑, larger: the mark on a seat); `size` — `sm` (12 px: beside a small word, « hôte ») or the default
// (14 px); `className`. CSS custom properties: `--crown` (its colour, a token), `--crown-size` (the icon's size),
// `--crown-shift` (the icon's vertical-align in its line: baseline). Class: `.crown` (icon.css).
import type { ComponentProps } from 'react';
import { cls } from '../cls';
import { Icon } from './Icon';

export type CrownProps = Omit<ComponentProps<'span'>, 'children'> & {
  label?: string;
  glyph?: 'icon' | 'emoji';
  size?: 'sm' | 'md';
};

export function Crown({ label = 'Hôte', glyph = 'icon', size = 'md', className, ...rest }: CrownProps) {
  return (
    <span
      className={cls('crown', glyph === 'emoji' && 'emoji', size === 'sm' && 'sm', className)}
      role="img"
      aria-label={label}
      title={label}
      {...rest}
    >
      {glyph === 'emoji' ? '👑' : <Icon name="crown" />}
    </span>
  );
}
