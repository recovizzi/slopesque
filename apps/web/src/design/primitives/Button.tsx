// The button of the app (`.btn`), and LinkButton, a link that looks like one.
// Props:
// - `variant`: `primary` (default: filled with the accent), `ghost` (quiet, on the surface), `danger` (outlined red),
//   `danger-fill` (filled red: a final step);
// - `size`: `xs` (a toggle among small choices: amounts, values), `sm`, `md` (default), `big` (a page's main action);
// - `icon`: an icon before the text;
// - `pressed` (Button): a toggle, rendered as `aria-pressed`; at size `xs`, pressed is filled with the accent;
// - `busy` (Button): waiting for the server — disabled, `aria-busy`, and `busyText` ("Vérification…" by default) in
//   place of its text;
// - `type` is "button" unless given ("submit" in a form); LinkButton: `href`, `external` (a new tab).
// CSS custom properties (button.css; set on the feature's own class, on the button itself): `--btn-bg` (its
// background) and `--btn-ink` (its text), for a button coloured by its feature (Oui in green, Non in red).
// No outer margin, at any size: the space around a button is its parent's `gap`, or the feature's placement class.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'danger-fill';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'big';
interface Look {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** An icon before the text. */
  icon?: IconName;
  className?: string;
  children?: ReactNode;
}
export type ButtonProps = Look &
  ComponentProps<'button'> & {
    /** A toggle: rendered as aria-pressed (absent when not given). */
    pressed?: boolean;
    /** Waiting: disabled, aria-busy, `busyText` in place of the text. */
    busy?: boolean;
    /** The text while busy ("Vérification…" by default). */
    busyText?: ReactNode;
  };
export type LinkButtonProps = Look &
  ComponentProps<'a'> & {
    href: string;
    /** Opened in a new tab (target, rel). */
    external?: boolean;
  };

/** The classes of a button: for an element that must stay something else (a <label> that opens a file…). */
export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string) =>
  cls('btn', variant !== 'primary' && variant, size !== 'md' && size, className);

export function Button({
  variant,
  size,
  icon,
  className,
  children,
  pressed,
  busy,
  busyText = 'Vérification…',
  ...rest
}: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, className)}
      type="button"
      aria-pressed={pressed}
      {...rest}
      {...(busy && { disabled: true, 'aria-busy': true })}
    >
      {icon && <Icon name={icon} />}
      {busy ? busyText : children}
    </button>
  );
}

export function LinkButton({ variant, size, icon, className, children, external, ...rest }: LinkButtonProps) {
  return (
    <a
      className={buttonClass(variant, size, className)}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </a>
  );
}
