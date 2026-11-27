// A player's round: the profile photo (in this room), or the first letter of the name on the player's colour; a robot's
// is grey with its icon. Props: `name`, `hue`, `photo`; `size` — `xs` 20 px, `sm` 28 px (the default: lists), `md` 32 px
// (the header), `lg` 56 px (Profil); `robot` (a robot plays: no name, no photo); `onClick` (the header's avatar: a
// <button> instead of a <span>, with `label` as its name); `title`; `className` (to place it).
// CSS custom property: `--c` (set from `hue`). Class: `.avatar`.
import type { MouseEventHandler } from 'react';
import { hueColor } from '@slopesque/engines';
import { cls, cssVars } from '../cls';
import { Icon } from './Icon';

/** A player's colour from its hue (0 → 359). */
export const colorOf = (hue: number) => hueColor(hue);

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg';
export interface AvatarProps {
  name: string;
  hue: number;
  photo?: string | null;
  size?: AvatarSize;
  robot?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  title?: string;
  label?: string;
  className?: string;
}

export function Avatar({ name, hue, photo, size = 'sm', robot, onClick, title, label, className }: AvatarProps) {
  const style = cssVars({ c: colorOf(hue) });
  const shown = robot ? null : photo;
  const face = robot ? (
    <Icon name="bot" />
  ) : shown ? (
    <img src={shown} alt="" draggable={false} />
  ) : (
    name.slice(0, 1).toUpperCase()
  );
  const classes = cls('avatar', size !== 'md' && size, robot && 'robot', shown && 'has-photo', className);
  return onClick ? (
    <button className={classes} type="button" onClick={onClick} style={style} title={title} aria-label={label}>
      {face}
    </button>
  ) : (
    <span className={classes} style={style} title={title}>
      {face}
    </span>
  );
}
