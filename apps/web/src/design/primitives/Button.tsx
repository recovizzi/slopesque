// The button of the app (`.btn`), and LinkButton, a link that looks like one.
// Props:
// - `variant`: `primary` (default: filled with the accent), `ghost` (quiet, on the surface), `danger` (outlined red),
//   `danger-fill` (filled red: a final step);
// - `size`: `xs` (a toggle among small choices: amounts, values), `sm`, `md` (default), `big` (a page's main action);
// - `icon`: an icon before the text;
// - `tone`: `plain` (default) or `glass`, a button of an overlay (over a picture: Dessin's editor) — the overlay's
//   control height (--control-overlay, 36 px), a pill; `ghost` on the glass surface itself (glass.css), `primary` in
//   the accent (Enregistrer);
// - `pressed` (Button): a toggle, rendered as `aria-pressed`; at size `xs`, pressed is filled with the accent; above,
//   the pressed one is framed in the text's colour and the others dimmed (Oui / Non);
// - `done` (Button): a step already taken (« Prêt ✓ »): disabled, less faded than a disabled button (`.is-done`);
// - `busy` (Button): waiting for the server — disabled, `aria-busy`, and `busyText` ("Vérification…" by default) in
//   place of its text;
// - `blocked` (Button): the reason the action can't be done now (null: it can): `aria-disabled`, the reason in the
//   library's tooltip (`data-tip`, unless given), the click ignored — the button stays focusable and says why;
// - `type` is "button" unless given ("submit" in a form); LinkButton: `href`, `external` (a new tab).
// CSS custom properties (button.css; set on the feature's own class, on the button itself): `--btn-bg` (its
// background) and `--btn-ink` (its text), for a button coloured by its feature (Oui in green, Non in red); its
// geometry at any size: `--btn-pad` (padding), `--btn-text` (font size), `--btn-weight`, `--btn-gap` (icon to text).
// No outer margin, at any size: the space around a button is its parent's `gap`, or the feature's placement class.
import type { ComponentProps, ReactNode } from 'react';
import { cls } from '../cls';
import { Icon, type IconName } from './Icon';

export type ButtonVariant = 'primary' | 'ghost' | 'danger' | 'danger-fill';
export type ButtonSize = 'xs' | 'sm' | 'md' | 'big';
interface Look {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** `glass`: a button of an overlay, 36 px high, a pill (on the glass surface when `ghost`). */
  tone?: 'plain' | 'glass';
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
    /** A step already taken: disabled, less faded. */
    done?: boolean;
    /** Why the action can't be done now (null: it can): greyed with its reason, the click ignored. */
    blocked?: string | null;
  };
export type LinkButtonProps = Look &
  ComponentProps<'a'> & {
    href: string;
    /** Opened in a new tab (target, rel). */
    external?: boolean;
  };

/** The classes of a button: for an element that must stay something else (a <label> that opens a file…). */
const buttonClass = (
  variant: ButtonVariant = 'primary',
  size: ButtonSize = 'md',
  tone: 'plain' | 'glass' = 'plain',
  className?: string,
) =>
  cls(
    'btn',
    variant !== 'primary' && variant,
    size !== 'md' && size,
    tone === 'glass' && 'on-glass',
    tone === 'glass' && variant === 'ghost' && 'glass',
    className,
  );

export function Button({
  variant,
  size,
  tone,
  icon,
  className,
  children,
  pressed,
  busy,
  busyText = 'Vérification…',
  done,
  blocked,
  onClick,
  ...rest
}: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, size, tone, cls(done && 'is-done', className))}
      type="button"
      aria-pressed={pressed}
      {...(blocked && { 'aria-disabled': true, 'data-tip': blocked })}
      onClick={blocked ? undefined : onClick}
      {...rest}
      {...(done && { disabled: true })}
      {...(busy && { disabled: true, 'aria-busy': true })}
    >
      {icon && <Icon name={icon} />}
      {busy ? busyText : children}
    </button>
  );
}

export function LinkButton({ variant, size, tone, icon, className, children, external, ...rest }: LinkButtonProps) {
  return (
    <a
      className={buttonClass(variant, size, tone, className)}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </a>
  );
}
