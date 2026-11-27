// ?kit: Countdown (each format, over) and Elapsed (a game's clock), stopped so that the page's screenshots stay the
// same; a Countdown in a Timer.
import { Fragment, useState, type ReactNode } from 'react';
import { Countdown, Elapsed, Timer } from '../../../design';

export const title = 'Countdown, Elapsed';
export const order = 62;

export default function Countdowns() {
  const [t0] = useState(() => Date.now()),
    left = (ms: number) => t0 + ms;
  const rows: [string, ReactNode][] = [
    ["'seconds'", <Countdown deadline={left(41_200)} format="seconds" on={false} />],
    ["'seconds', unit: false", <Countdown deadline={left(6_000)} format="seconds" unit={false} on={false} />],
    ["'short'", <Countdown deadline={left(245_000)} on={false} />],
    ["'short', 2 h", <Countdown deadline={left(7_500_000)} on={false} />],
    ["'short', hours: false", <Countdown deadline={left(7_500_000)} hours={false} on={false} />],
    ["'long'", <Countdown deadline={left(7_500_000)} format="long" on={false} />],
    ["'clock'", <Countdown deadline={left(65_000)} format="clock" on={false} />],
    ['terminé', <Countdown deadline={left(-3_000)} on={false} />],
    ['Elapsed', <Elapsed since={t0 - 65_400} on={false} />],
    ['Elapsed, 1 h', <Elapsed since={t0 - 3_725_000} on={false} />],
    [
      'dans un Timer',
      <Timer ratio={0.3}>
        <Countdown deadline={left(18_000)} format="long" on={false} />
      </Timer>,
    ],
  ];
  return (
    <dl className="kit-list">
      {rows.map(([name, piece]) => (
        <Fragment key={name}>
          <dt>{name}</dt>
          <dd>{piece}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
