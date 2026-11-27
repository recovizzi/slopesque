// The time left until a moment (`.countdown`, role="timer"): its text only, drawn again every `every` ms by itself
// alone (the screen around it is not), and no longer once it reads 0. Its look is the one of where it sits: no
// stylesheet. The text is lib/time.ts's formatDuration.
//   deadline  the moment (ms since 1970: the server's time when `skew` is given)
//   skew      the server's time − this device's (app/hooks.ts: useClockSkew()), 0 by default
//   format    'seconds' « 42 s », 'short' « 4:05 » (default), 'long' « 2 h 05 min », 'clock' « 01:05 »
//   round, unit, hours   formatDuration's options (a time left rounds up)
//   every     how often it is drawn again, in ms (1000)
//   on        false: it stops counting (a vote over)
// Other attributes go to the <span> (title, data-*).
import type { ComponentProps } from 'react';
import { formatDuration, type DurationFormat, type DurationOptions } from '../../lib/time';
import { cls } from '../cls';
import { useNow } from '../clock';

export interface CountdownProps extends Omit<ComponentProps<'span'>, 'children'>, DurationOptions {
  deadline: number;
  skew?: number;
  format?: DurationFormat;
  every?: number;
  on?: boolean;
}

export function Countdown({
  deadline,
  skew = 0,
  format = 'short',
  round,
  unit,
  hours,
  every = 1000,
  on = true,
  className,
  ...rest
}: CountdownProps) {
  const now = useNow(every, on, deadline - skew);
  return (
    <span role="timer" className={cls('countdown', className)} {...rest}>
      {formatDuration(deadline - (now + skew), format, { round, unit, hours })}
    </span>
  );
}
