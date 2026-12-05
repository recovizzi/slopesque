// A square button with only an icon (`.icon-btn`, 32 px; `sm` 26 px; `lg` the overlay's control height,
// --control-overlay, 36 px: Dessin's editor): its label is said by `aria-label` and shown on
// hover (`title`, the label unless given; `tip`: in the library's tooltip instead, HoverTip, on hover and on keyboard
// focus). `count` puts a `Counter` on its corner (nothing at 0), read after the label with `countLabel` (« 2 nouveaux
// messages ») and in `countTone` (`danger` red by default, or `accent`). `shape="round"`: a circle; `tone="glass"`: on
// the glass surface (glass.css: dark, translucent over the page blurred, light ink; the image viewer's controls).
// `pressed`: a toggle (`aria-pressed`, tinted in the accent while true: a mark at the caret in the text editor's
// tools; on the glass, the accent itself, its icon in --accent-text — the tokens --pressed-bg, --pressed-ink);
// left out, no `aria-pressed`.
// CSS custom properties: none. Classes: `.icon-btn`, `.sm`, `.lg`, `.round`, `.glass`, `.has-count`.
import type { ComponentProps } from 'react';
import { cls } from '../cls';
import { Counter, type CounterTone } from './Counter';
import { Icon, type IconName } from './Icon';

export type IconButtonProps = ComponentProps<'button'> & {
  icon: IconName;
  label: string;
  size?: 'sm' | 'md' | 'lg';
  shape?: 'square' | 'round';
  tone?: 'plain' | 'glass';
  /** Its label in the library's tooltip (data-tip) rather than the browser's (title). */
  tip?: boolean;
  count?: number;
  countLabel?: string;
  countTone?: CounterTone;
  /** A toggle: pressed (true) or not (false). */
  pressed?: boolean;
};

export function IconButton({
  icon,
  label,
  title = label,
  size = 'md',
  shape = 'square',
  tone = 'plain',
  tip = false,
  count = 0,
  countLabel,
  countTone,
  pressed,
  className,
  ...rest
}: IconButtonProps) {
  const counted = count > 0;
  const said = countLabel ?? String(count);
  return (
    <button
      className={cls(
        'icon-btn',
        size !== 'md' && size,
        shape === 'round' && 'round',
        tone === 'glass' && 'glass',
        counted && 'has-count',
        className,
      )}
      type="button"
      title={tip ? undefined : title}
      data-tip={tip ? title : undefined}
      aria-label={counted ? `${label}, ${said}` : label}
      aria-pressed={pressed}
      {...rest}
    >
      <Icon name={icon} />
      <Counter count={count} label={said} tone={countTone} corner />
    </button>
  );
}
