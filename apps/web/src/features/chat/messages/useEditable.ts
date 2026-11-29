// Which of my messages show the pencil (openspec: add-message-edit): those I may still edit, by the server's rule at
// the server's time (my clock corrected by the skew). One timer for the whole list: a second's interval, only while one
// of my messages can be edited, that sets the state only when the set changes — the list is drawn again when a pencil
// comes or goes, never every second.
import { useEffect, useState } from 'react';
import type { MessageView } from '@slopesque/shared';
import { useClockSkew } from '../../../app/hooks';
import { editableIds } from '../model';

const TICK = 1000;

export function useEditable(messages: readonly MessageView[], me: string): ReadonlySet<number> {
  const skew = useClockSkew();
  const [now, setNow] = useState(() => Date.now());
  // a message of mine newer than `now` is editable: the interval starts with it and catches up within a second
  const ids = editableIds(messages, me, now + skew),
    key = ids.join(',');
  useEffect(() => {
    if (!key) return;
    const t = setInterval(() => {
      const at = Date.now();
      if (editableIds(messages, me, at + skew).join(',') !== key) setNow(at);
    }, TICK);
    return () => clearInterval(t);
  }, [messages, me, skew, key]);
  return new Set(ids);
}
