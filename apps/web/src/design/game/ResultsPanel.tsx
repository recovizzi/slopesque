// The results of a round, the same in every activity (openspec ui-library, « Résultats des manches identiques d'une
// activité à l'autre », « Résultats en trois temps »): the card games' look — a raised box, its title (who won), the
// outcome under it (by how much), one row per player (his points large), a short breakdown in named steps, the whole
// computation on demand, then what comes next (a `HostNext`).
// ResultsPanel props: `title` (an <h3>), `outcome` (a bold line under the title: « Contrat rempli de 12 points »),
// `tone` (the outcome's colour: `ok`, `danger`; none: the text's — the words say it too), `note` (a muted line,
// centred), `children` (the rows: `ScoreRow`s, in an ordered list; none: no list), `breakdown` (after the rows: a
// `ResultSteps`), `details` (shown on demand: a native <details>, closed), `detailsLabel` (its summary, « Le détail du
// calcul »), `detailsOpen` (opened at first: the ?kit), `footer` (last: `HostNext`…), `className` (its placement, the
// e2e's mark), the other attributes go to the <div>.
// ScoreRow props: `who` (the player: a `PlayerName`, a name, a team), `color` (a dot of that colour before it, also
// set as `--c` on the row), `rank` (a place, before the dot), `detail` (a muted line under the name), `badge` (after
// the name: a role, « PERFECT »), `extra` (a muted column before the points: « 81 pts », a distance), `points` (a
// number is signed, « +12 » or « -40 » in red; text is shown as is: « 42 % »; `null`: « — »), `zero` (how 0 is
// written: « +0 » by default, « 0 » for the Tarot), `bot` (a robot's seat: the row muted, its « — » says why).
// ResultSteps props: `steps` ({ label, value, total? }: a named step and its value; `total`: a line above it, bold),
// the other attributes go to the <dl>.
// CSS custom properties (set on the feature's own class): --results-gap (between its parts, --space-4), --results-pad
// (--space-6 --space-8), --results-radius (--radius), --results-shadow (--shadow), --results-max-width (none),
// --results-row-gap (inside a row, --space-3), --results-rank-width (14px).
// Classes: .results-panel (-title, -outcome .is-ok .is-danger, -list, -details, -summary), .score-row (-rank, -who,
// -detail, -extra, -points; .is-bot, .is-negative), .result-steps (.result-step, .is-total).
// Historical: the points also carry `.pts` (the e2e read `.hd-results .pts`).
import type { ComponentProps, ReactNode } from 'react';
import { cls, cssVars } from '../cls';
import { Note } from '../composites/Note';
import { Dot } from '../primitives/Dot';

export type ResultsPanelProps = Omit<ComponentProps<'div'>, 'title'> & {
  title: ReactNode;
  outcome?: ReactNode;
  tone?: 'ok' | 'danger';
  note?: ReactNode;
  breakdown?: ReactNode;
  details?: ReactNode;
  detailsLabel?: ReactNode;
  detailsOpen?: boolean;
  footer?: ReactNode;
};

export function ResultsPanel(props: ResultsPanelProps) {
  const { title, outcome, tone, note, breakdown, details, detailsLabel, detailsOpen, footer, ...more } = props,
    { className, children, ...rest } = more;
  return (
    <div className={cls('results-panel', className)} {...rest}>
      <h3 className="results-panel-title">{title}</h3>
      {outcome && <p className={cls('results-panel-outcome', tone && `is-${tone}`)}>{outcome}</p>}
      {note && <Note align="center">{note}</Note>}
      {children && <ol className="results-panel-list">{children}</ol>}
      {breakdown}
      {details && (
        <details className="results-panel-details" open={detailsOpen}>
          <summary className="results-panel-summary">{detailsLabel ?? 'Le détail du calcul'}</summary>
          {details}
        </details>
      )}
      {footer}
    </div>
  );
}

export interface ResultStep {
  label: ReactNode;
  value: ReactNode;
  total?: boolean;
}

/** Named steps, each a label and its value (« À faire : 41 points ») — never a formula. */
export function ResultSteps({ steps, className, ...rest }: ComponentProps<'dl'> & { steps: ResultStep[] }) {
  return (
    <dl className={cls('result-steps', className)} {...rest}>
      {steps.map((s, k) => (
        <div key={k} className={cls('result-step', s.total && 'is-total')}>
          <dt>{s.label}</dt>
          <dd>{s.value}</dd>
        </div>
      ))}
    </dl>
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
