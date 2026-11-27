// The time spent since a moment (`.elapsed`, role="timer"): a game's clock, drawn again every `every` ms by itself
// alone (the screen around it is not). Its look is the one of where it sits: no stylesheet. The text is lib/time.ts's
// formatDuration, rounded down (a time spent).
//   since     the moment (ms since 1970: the server's time when `skew` is given)
//   skew      the server's time − this device's (app/hooks.ts: useClockSkew()), 0 by default
//   format    'clock' « 01:05 », « 1:02:05 » (default), or 'seconds', 'short', 'long'
//   every     how often it is drawn again, in ms (1000)
//   on        false: it stops counting (a game over)
// Other attributes go to the <span> (title, data-*).
import type { ComponentProps } from 'react';
import { formatDuration, type DurationFormat } from '../../lib/time';
import { cls } from '../cls';
import { useNow } from '../clock';

export interface ElapsedProps extends Omit<ComponentProps<'span'>, 'children'> {
  since: number;
  skew?: number;
  format?: DurationFormat;
  every?: number;
  on?: boolean;
}

export function Elapsed({
  since,
  skew = 0,
  format = 'clock',
  every = 1000,
  on = true,
  className,
  ...rest
}: ElapsedProps) {
  const now = useNow(every, on);
  return (
    <span role="timer" className={cls('elapsed', className)} {...rest}>
      {formatDuration(now + skew - since, format, { round: 'down' })}
    </span>
  );
}
