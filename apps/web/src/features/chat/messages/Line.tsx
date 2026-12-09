// A line of the chat's list: the one `<li class="msg" data-msg>` the list scrolls to, flashes and observes (MessageList
// owns it). A kind's own line (lines.ts: a vote, a poll, a credit…) gives its content and the classes of its state.
import type { ReactNode } from 'react';
import { cls } from '../../../design';

export function Line({ id, className, children }: { id: number; className?: string; children: ReactNode }) {
  return (
    <li className={cls('msg', className)} data-msg={id}>
      {children}
    </li>
  );
}
