// A line of the chat's list: the one `<li class="msg" data-msg>` the list scrolls to, flashes and observes. Every line
// is drawn through it: a kind's own line (lines.ts: a vote, a poll, a credit…) gives its content and the classes of its
// state, a player's message (Message.tsx) its whole bubble and a ref to place its reaction bar.
import type { ReactNode, Ref } from 'react';
import { cls } from '../../../design';

export function Line({
  id,
  className,
  ref,
  children,
}: {
  id: number;
  className?: string;
  ref?: Ref<HTMLLIElement>;
  children: ReactNode;
}) {
  return (
    <li ref={ref} className={cls('msg', className)} data-msg={id}>
      {children}
    </li>
  );
}
