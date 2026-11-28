// A moment written as its time, « 14:32 » (`<time class="timestamp">`): its exact instant in `dateTime` (read by screen
// readers and tools), its full date and time in a tip on hover (`title`: « samedi 28 novembre 2026 à 14:32 »). In the
// player's time zone, by lib/moments.ts. Props: `at` (ms since 1970), `title` (another tip), `className`; the other
// attributes go to the <time>. Small and muted; its place is set by its user's class. Class: `.timestamp`.
import type { ComponentProps } from 'react';
import { clockTime, fullDateTime } from '../../lib/moments';
import { cls } from '../cls';

export type TimestampProps = Omit<ComponentProps<'time'>, 'dateTime' | 'children'> & { at: number };

export function Timestamp({ at, title, className, ...rest }: TimestampProps) {
  return (
    <time
      className={cls('timestamp', className)}
      dateTime={new Date(at).toISOString()}
      title={title ?? fullDateTime(at)}
      {...rest}
    >
      {clockTime(at)}
    </time>
  );
}
