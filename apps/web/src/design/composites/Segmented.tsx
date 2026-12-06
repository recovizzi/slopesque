// A choice among a few, side by side, joined (`.seg-group` of `.seg`, the chosen one `.on`): a poll's kind of answer…
// A group of toggle buttons (role group, each option a button with aria-pressed: the polls' e2e read them), controlled
// by its parent: a click or an arrow key gives the option's value to `onChange`; the arrows skip the disabled options
// and go round the ends, Home and End reach the first and the last; only the chosen option is in the Tab order.
// Props: `options` ({ value, label, name? (its accessible name when the label shown is short: « 10 » read « 10 images
// par seconde »), title?, disabled?, and any `data-*` attribute, set on its button: the e2e read them }), `value`, `onChange(value)`, `label` (what is chosen, for screen readers), `size` (`xs`: small values side by
// side; `md`, the default; `lg`: a form's main choice, wider and bold), `wrap` (the options go to the next line when
// the row is full), `fill` (the group takes the width of its row, its options share it equally: a form's main
// choice), `tone` (`glass`: on the glass of an overlay — a light pill track, its options in the glass's ink, the chosen
// one under the accent round that glides from the old choice to the new one: glide.tsx; Dessin's options bar),
// `menu` (a choice inside a Menu — « Appliquer à : Image | Sélection | Toutes »: its options are the menu's radio
// items, `menuitemradio` with `aria-checked`, so the menu's Up and Down reach them like its other items, Left and Right
// change the choice, Home and End stay the menu's), `className` (placement). CSS custom properties: none.
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { onArrowKey, tabStop } from './arrows';
import { GlideMark, useGlide } from './glide';

export type SegmentedOption<T extends string> = {
  value: T;
  label: ReactNode;
  /** Its accessible name, when the label shown is short (« 10 » for « 10 images par seconde »). */
  name?: string;
  title?: string;
  disabled?: boolean;
} & { [data: `data-${string}`]: string | number | undefined };
export interface SegmentedProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** What is chosen, for screen readers. */
  label?: string;
  size?: 'xs' | 'md' | 'lg';
  /** The options wrap to the next line when the row is full. */
  wrap?: boolean;
  /** The group takes its row's width, the options share it equally. */
  fill?: boolean;
  /** `glass`: on the glass of an overlay, the chosen option under the gliding accent round. */
  tone?: 'plain' | 'glass';
  /** Inside a Menu: its options are the menu's radio items (Up and Down are the menu's, Left and Right the choice's). */
  menu?: boolean;
  className?: string;
}

/** The chosen option of a group (the gliding round's place). */
const CHOSEN = ':scope > .seg.on';
/** In a menu, only Left and Right change the choice: Up, Down, Home and End go on to the menu. */
const ALONG = new Set(['ArrowLeft', 'ArrowRight']);

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
  wrap,
  fill,
  tone = 'plain',
  menu = false,
  className,
}: SegmentedProps<T>) {
  const glass = tone === 'glass',
    mark = useGlide(glass, CHOSEN);
  const disabled = options.map(o => !!o.disabled),
    chosen = options.findIndex(o => o.value === value),
    stop = tabStop(chosen, disabled);
  return (
    <span
      className={cls(
        'seg-group',
        size !== 'md' && size,
        wrap && 'wrap',
        fill && 'fill',
        glass && 'on-glass has-glide',
        menu && 'in-menu',
        className,
      )}
      role="group"
      aria-label={label}
      onKeyDown={e => {
        if (menu && !ALONG.has(e.key)) return;
        if (menu) e.stopPropagation();
        // in a menu the focus may rest on another option than the chosen one (reached by Up and Down): from there
        const at = menu ? [...e.currentTarget.querySelectorAll('.seg')].indexOf(e.target as Element) : -1;
        onArrowKey(e, '.seg', at >= 0 ? at : chosen, disabled, i => onChange(options[i]!.value), menu);
      }}
    >
      {glass && <GlideMark mark={mark} />}
      {options.map(({ value: v, label: text, name, title, disabled: off, ...data }, i) => (
        <button
          key={v}
          type="button"
          className={cls('seg', v === value && 'on')}
          title={title}
          aria-label={name}
          {...(menu
            ? { role: 'menuitemradio', 'aria-checked': v === value }
            : { 'aria-pressed': v === value, tabIndex: i === stop ? 0 : -1 })}
          disabled={off}
          {...data}
          onClick={() => onChange(v)}
        >
          {text}
        </button>
      ))}
    </span>
  );
}
