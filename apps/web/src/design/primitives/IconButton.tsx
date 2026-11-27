// A square button with only an icon (`.icon-btn`, 32 px; `sm` 26 px): its label is said by `aria-label` and shown on
// hover (`title`, the label unless given). `count` puts a `Counter` on its corner (nothing at 0), read after the label
// with `countLabel` (« 2 nouveaux messages ») and in `countTone` (`danger` red by default, or `accent`).
// CSS custom properties: none. Classes: `.icon-btn`, `.sm`, `.has-count`.
import type { ComponentProps } from 'react';
import { cls } from '../cls';
import { Counter, type CounterTone } from './Counter';
import { Icon, type IconName } from './Icon';

export type IconButtonProps = ComponentProps<'button'> & {
  icon: IconName;
  label: string;
  size?: 'sm' | 'md';
  count?: number;
  countLabel?: string;
  countTone?: CounterTone;
};

export function IconButton({
  icon,
  label,
  title = label,
  size = 'md',
  count = 0,
  countLabel,
  countTone,
  className,
  ...rest
}: IconButtonProps) {
  const counted = count > 0;
  const said = countLabel ?? String(count);
  return (
    <button
      className={cls('icon-btn', size === 'sm' && 'sm', counted && 'has-count', className)}
      type="button"
      title={title}
      aria-label={counted ? `${label}, ${said}` : label}
      {...rest}
    >
      <Icon name={icon} />
      <Counter count={count} label={said} tone={countTone} corner />
    </button>
  );
}
