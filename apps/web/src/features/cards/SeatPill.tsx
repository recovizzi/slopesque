// The players around the table: a seat's pill (the avatar, the name cut with « … », a line under it, what goes on the
// right; a robot's icon on the top-right corner, a mark on the top-left one), the button to propose a kick that
// floats under it, the row of pills (all on one row up to 4, else two rows; more rows when the panel is too narrow for
// them, seats.css), the table's badges (a role, a bid, a bonus, the tricks won). Their look: cards.css, seats.css. A
// seat no player is behind (`hue` null) has the robots' grey avatar (its colour, `ROBOT_COLOR`), its initial kept.
import { Children, type HTMLAttributes, type ReactNode } from 'react';
import { Avatar, Badge, cls, cssVars, Icon, Pressable, type BadgeProps } from '../../design';
import { seatCols, type Late, type Seated, type SeatLate } from './model';

const BOT_TITLE = 'Un robot joue cette place';
/** Something to show (not only null, false or empty lists). */
const filled = (node: ReactNode) => Children.toArray(node).length > 0;

/** The robot's icon: a robot plays the seat (for a player who left: until the end of the round); its name for a
 *  screen reader, « Robot ». */
const BotMark = ({ corner }: { corner?: boolean }) => (
  <span className={cls('seat-bot', corner && 'corner')} role="img" aria-label="Robot" title={BOT_TITLE}>
    <Icon name="bot" />
  </span>
);

/** A seat's name, the robot's icon after it if a robot plays it (the results' lines: a space between them, unseen in a
 *  flex row). */
export const SeatLabel = ({ p }: { p: Pick<Seated, 'name' | 'bot'> }) => (
  <>
    <span className="seat-name">{p.name}</span>
    {p.bot && (
      <>
        {' '}
        <BotMark />
      </>
    )}
  </>
);

interface SeatPillProps extends Omit<HTMLAttributes<HTMLElement>, 'children'>, Partial<SeatLate> {
  p: Seated;
  /** A <div> when the pill is a part of the seat's place (the Hold'em: the pill, then the bet under it); a <span> in a
   *  button (a list's face: the Paquets de cartes' robots' names). */
  as?: 'li' | 'div' | 'span';
  /** The line under the name (badges, a state); left out when empty. */
  sub?: ReactNode;
  /** On the right (the count of the seat's cards…). */
  side?: ReactNode;
  /** On the top-left corner. */
  mark?: ReactNode;
  /** Floats under the pill. */
  extra?: ReactNode;
  /** Propose the kick of a late player (`lateSecs`: the red edge and « Exclure ? » under the pill). */
  onKick?: () => void;
  /** In place of the name: its field (the robots' names of the Paquets de cartes app, edited on their pill). */
  name?: ReactNode;
}

/** A seat's pill, the same size for all (the row shares the table's width). */
export function SeatPill({
  p,
  as: Tag = 'li',
  className,
  sub,
  side,
  mark,
  extra,
  name,
  lateSecs = null,
  lateVote = false,
  onKick,
  style,
  ...rest
}: SeatPillProps) {
  const late = lateSecs !== null;
  return (
    <Tag
      className={cls('cg-seat', p.hue === null && 'is-robot', className, late && 'is-late')}
      style={cssVars({ c: p.color }, style)}
      {...rest}
    >
      {mark}
      {p.bot && <BotMark corner />}
      <Avatar
        name={p.name}
        hue={p.hue ?? 0}
        color={p.hue === null ? p.color : undefined}
        photo={p.bot ? null : p.photo}
        size="xs"
        className="seat-avatar"
      />
      <span className="seat-main">
        {name ?? (
          <span className="seat-name" title={p.name}>
            {p.name}
          </span>
        )}
        {filled(sub) && <span className="seat-sub">{sub}</span>}
      </span>
      {filled(side) && <span className="seat-side">{side}</span>}
      {extra}
      {late && onKick && <KickButton late={{ secs: lateSecs, vote: lateVote }} onKick={onKick} />}
    </Tag>
  );
}

/** The row of the other seats around the table. */
export const Seats = ({ n, children }: { n: number; children: ReactNode }) => (
  <ul className="cg-seats" style={cssVars({ cols: seatCols(n) })}>
    {children}
  </ul>
);

/** A player's turn has lasted 30 s: a button under his pill to propose the vote (as /kick), or the vote running. */
export function KickButton({ late, onKick }: { late: Pick<Late, 'secs' | 'vote'> | null; onKick: () => void }) {
  if (!late) return null;
  if (late.vote) return <span className="seat-kick is-vote">vote en cours</span>;
  return (
    <Pressable
      className="seat-kick"
      data-action="kick"
      title={`Son tour dure depuis ${late.secs} s : proposer au vote qu'un robot joue à sa place (comme /kick)`}
      onClick={onKick}
    >
      <Icon name="kick" />
      Exclure ?
    </Pressable>
  );
}

/** A pill of the card table — a role, a bid, a bonus, the tricks won — on a seat, in the results, among my actions, in
 *  the rules: a `Badge` of the table's own colours (seats.css: `.cg-badge`, smaller and bolder than the app's), `kind`
 *  its colour (`president`, `vice`, `vtdc`, `tdc`, `handful`, `chelem`, `tricks`, `trumps`; none: the table's grey). */
export const TableBadge = ({ kind, className, ...rest }: Omit<BadgeProps, 'tone'> & { kind?: string }) => (
  <Badge tone="custom" className={cls('cg-badge', kind && `cg-badge-${kind}`, className)} {...rest} />
);
