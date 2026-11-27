// The results of a round, the same in every activity (openspec ui-library, « Résultats des manches identiques d'une
// activité à l'autre »): the card games' look — a raised box, its title, a line under it, one row per player, then
// what comes next (a `HostNext`).
// ResultsPanel props: `title` (an <h3>), `note` (a muted line under the title, centred: the contract), `children`
// (the rows: `ScoreRow`s, in an ordered list; none: no list), `footer` (after the list: `HostNext`, a score sheet…),
// `className` (its placement: the card table lays it over the pile; and the e2e's mark), the other attributes go to
// the <div>.
// ScoreRow props: `who` (the player: a `PlayerName`, a name, a team), `color` (a dot of that colour before it, also
// set as `--c` on the row), `rank` (a place, before the dot), `detail` (a muted line under the name), `badge` (after
// the name: a role, « PERFECT »), `extra` (a muted column before the points: « 81 pts », a distance), `points` (a
// number is signed, « +12 » or « -40 » in red; text is shown as is: « 42 % »; `null`: « — »), `zero` (how 0 is
// written: « +0 » by default, « 0 » for the Tarot), `bot` (a robot's seat: the row muted, its « — » says why).
// CSS custom properties (set on the feature's own class): --results-gap (between its parts, --space-4), --results-pad
// (--space-6 --space-8), --results-radius (--radius), --results-shadow (--shadow), --results-max-width (none),
// --results-row-gap (inside a row, --space-3), --results-rank-width (14px).
// Classes: .results-panel (-title, -list), .score-row (-rank, -who, -detail, -extra, -points; .is-bot, .is-negative).
// Historical: the points also carry `.pts` (the e2e read `.hd-results .pts`).
import type { ComponentProps, ReactNode } from 'react';
import { cls, cssVars } from '../cls';
import { Note } from '../composites/Note';
import { Dot } from '../primitives/Dot';

export type ResultsPanelProps = Omit<ComponentProps<'div'>, 'title'> & {
  title: ReactNode;
  note?: ReactNode;
  footer?: ReactNode;
};

export function ResultsPanel({ title, note, footer, className, children, ...rest }: ResultsPanelProps) {
  return (
    <div className={cls('results-panel', className)} {...rest}>
      <h3 className="results-panel-title">{title}</h3>
      {note && <Note align="center">{note}</Note>}
      {children && <ol className="results-panel-list">{children}</ol>}
      {footer}
    </div>
  );
}

export type ScoreRowProps = Omit<ComponentProps<'li'>, 'color'> & {
  who: ReactNode;
  color?: string;
  rank?: ReactNode;
  detail?: ReactNode;
  badge?: ReactNode;
  extra?: ReactNode;
  points: number | string | null;
  zero?: string;
  bot?: boolean;
};

/** « +12 », « -40 », 0 as `zero` (« +0 »); text as is; nothing: « — ». */
export const pointsText = (points: number | string | null, zero = '+0') =>
  points === null
    ? '—'
    : points === 0
      ? zero
      : typeof points === 'number'
        ? `${points < 0 ? '' : '+'}${points}`
        : points;

export function ScoreRow(props: ScoreRowProps) {
  const { who, color, rank, detail, badge, extra, points, zero, bot, className, style, ...rest } = props;
  const negative = typeof points === 'number' && points < 0;
  return (
    <li className={cls('score-row', bot && 'is-bot', className)} style={cssVars({ c: color }, style)} {...rest}>
      {rank !== undefined && <span className="score-row-rank">{rank}</span>}
      {color && <Dot color={color} />}
      <span className="score-row-who">
        {who}
        {detail && <small className="score-row-detail">{detail}</small>}
      </span>
      {badge}
      {extra !== undefined && <span className="score-row-extra">{extra}</span>}
      <span
        className={cls('score-row-points pts', negative && 'is-negative')}
        title={points === null && bot ? 'Un robot : pas de points' : undefined}
      >
        {pointsText(points, zero)}
      </span>
    </li>
  );
}
