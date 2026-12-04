// A set of robots' names drawn with the table's robot pills (openspec: add-decks-app, « Un jeu de noms de robots »):
// a robot's pill (SeatPill: the robots' grey avatar, the robot's icon on its corner), the group of three on the
// app's felt (the set's first three names, one above the other, a little turned: BotsPile), the set's ten names in a
// row that scrolls on hover (the host's list in Partie: BotsRow). The names are a player's text: React's text only.
import { BotNames } from '@slopesque/engines';
import type { ReactNode } from 'react';
import { Marquee, cls } from '../../design';
import { ROBOT_COLOR, type Seated } from '../cards/model';
import { SeatPill } from '../cards/SeatPill';

/** A robot as its pill shows it. */
export const robot = (name: string): Seated => ({ name, color: ROBOT_COLOR, hue: null, bot: true, photo: null });

/** One robot's pill: its name, or a field in its place. */
export const BotPill = ({ name, field, className }: { name: string; field?: ReactNode; className?: string }) => (
  <SeatPill as="span" p={robot(name)} name={field} className={cls('dk-bot', className)} />
);

/** A set on the felt: its first three names, the first in front (null: Slopesque's). */
export function BotsPile({ names }: { names: readonly string[] | null }) {
  const [a, b, c] = names ?? BotNames.DEFAULTS;
  return (
    <span className="dk-bots">
      <BotPill name={c ?? ''} className="dk-bots-3" />
      <BotPill name={b ?? ''} className="dk-bots-2" />
      <BotPill name={a ?? ''} className="dk-bots-1" />
    </span>
  );
}

/** A set's ten names in a row (null: Slopesque's): scrolling on hover, or still. */
export const BotsRow = ({ names, run = 'hover' }: { names: readonly string[] | null; run?: 'hover' | 'off' }) => (
  <Marquee run={run}>
    {(names ?? BotNames.DEFAULTS).map((n, i) => (
      <BotPill key={i} name={n} className="dk-bot-mini" />
    ))}
  </Marquee>
);
