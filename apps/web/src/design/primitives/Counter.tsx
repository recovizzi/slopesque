// A number pill for what is new or waiting (messages, requests): nothing at 0, « 9+ » above 9. It is read by its
// `label`, which says the number and what it counts (« 2 nouveaux messages »): required, in French, composed by the
// caller. Props: `count`; `tone` — `danger` (red, the default) or `accent` (blue); `label`; `corner` (placed on the
// top-right corner of its parent, which must be `position: relative`: IconButton and Tabs do it). Used by `IconButton`
// (`count`) and `Tabs` (`count` of a tab); ready for the chat drawer's button (EXT-001).
// CSS custom properties: none. Class: `.counter`.
import type { ComponentProps } from 'react';
import { cls } from '../cls';

export type CounterTone = 'danger' | 'accent';
export type CounterProps = Omit<ComponentProps<'span'>, 'children' | 'aria-label'> & {
  count: number;
  label: string;
  tone?: CounterTone;
  corner?: boolean;
};

/** What the pill shows: the number, « 9+ » above 9. */
export const counterText = (count: number) => (count > 9 ? '9+' : String(count));

export function Counter({ count, label, tone = 'danger', corner, className, ...rest }: CounterProps) {
  if (!(count > 0)) return null;
  return (
    <span className={cls('counter', tone, corner && 'corner', className)} role="img" aria-label={label} {...rest}>
      {counterText(count)}
    </span>
  );
}
