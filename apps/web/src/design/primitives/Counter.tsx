// A number pill for what is new or waiting (messages, requests): nothing at 0, « 9+ » above 9. It is read by its
// `label`, which says the number and what it counts (« 2 nouveaux messages »): required, in French, composed by the
// caller. Props: `count`; `tone` — `danger` (red, the default) or `accent` (blue); `label`; `corner` (placed on the
// top-right corner of its parent, which must be `position: relative`: IconButton and Tabs do it). Used by `IconButton`
// (`count`) and `Tabs` (`count` of a tab), and so by the chat drawer's button (openspec add-unread-badge); its text
// (« 9+ ») is the unread rule's (lib/unread.ts), shared with the extension icon's badge.
// CSS custom properties: none. Class: `.counter`.
import type { ComponentProps } from 'react';
import { countText } from '../../lib/unread';
import { cls } from '../cls';

export type CounterTone = 'danger' | 'accent';
export type CounterProps = Omit<ComponentProps<'span'>, 'children' | 'aria-label'> & {
  count: number;
  label: string;
  tone?: CounterTone;
  corner?: boolean;
};

export function Counter({ count, label, tone = 'danger', corner, className, ...rest }: CounterProps) {
  if (!(count > 0)) return null;
  return (
    <span className={cls('counter', tone, corner && 'corner', className)} role="img" aria-label={label} {...rest}>
      {countText(count)}
    </span>
  );
}
