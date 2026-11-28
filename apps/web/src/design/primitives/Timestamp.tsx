// A moment written as its time, « 14:32 » (`<time class="timestamp">`): its exact instant in `dateTime` (read by screen
// readers and tools), its full date and time in the library's tooltip (`data-tip`, shown by HoverTip on hover and on
// keyboard focus: « samedi 28 novembre 2026 à 14:32 »), the same text given to screen readers by `aria-describedby`
// (a hidden <span> after the <time>). It takes the focus (tabIndex 0). In the player's time zone, by lib/moments.ts.
// Props: `at` (ms since 1970), `tip` (another tooltip), `className`; the other attributes go to the <time>. Small and
// muted; its place is set by its user's class. Class: `.timestamp`.
import { useId, type ComponentProps } from 'react';
import { clockTime, fullDateTime } from '../../lib/moments';
import { cls } from '../cls';

export type TimestampProps = Omit<ComponentProps<'time'>, 'dateTime' | 'children' | 'title'> & {
  at: number;
  tip?: string;
};

export function Timestamp({ at, tip, className, ...rest }: TimestampProps) {
  const id = useId(),
    text = tip ?? fullDateTime(at);
  return (
    <>
      <time
        className={cls('timestamp', className)}
        dateTime={new Date(at).toISOString()}
        data-tip={text}
        tabIndex={0}
        aria-describedby={id}
        {...rest}
      >
        {clockTime(at)}
      </time>
      <span id={id} hidden>
        {text}
      </span>
    </>
  );
}
