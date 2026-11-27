// The time left of a round (`.timer`): a Meter that empties (`ratio` 1 → 0), red when `urgent`, and its text in the
// middle (`children`: what is left, written by the feature or by a Countdown). The Meter is hidden from screen readers:
// the text says the time.
//   ratio     1 → 0, the part of the round left
//   urgent    the last seconds: the bar in red (.urgent on .timer, as before)
// Classes: .timer (read by the e2e), .timer-bar (its Meter), .timer-text. CSS: timer.css (the Meter's
// --meter-fill-opacity: the bar a little faded).
import type { ReactNode } from 'react';
import { cls } from '../cls';
import { Meter } from '../primitives/Meter';

export interface TimerProps {
  ratio: number;
  urgent?: boolean;
  children: ReactNode;
}

export function Timer({ ratio, urgent, children }: TimerProps) {
  return (
    <div className={cls('timer', urgent && 'urgent')}>
      <Meter className="timer-bar" size="lg" value={ratio} tone={urgent ? 'danger' : 'accent'} />
      <span className="timer-text">{children}</span>
    </div>
  );
}
