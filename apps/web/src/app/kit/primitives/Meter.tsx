// ?kit: Meter — a value in each size and tone, a rounded fill, stacked parts, blocks with their thresholds, a label.
import { Fragment, type ReactNode } from 'react';
import { cssVars, Meter } from '../../../design';

export const title = 'Meter';
export const order = 70;

/** A code's strength: red, then orange, then green. */
const STRENGTH = [
  { from: 0, tone: 'danger' },
  { from: 0.5, tone: 'warn' },
  { from: 1, tone: 'ok' },
] as const;

const rows: [string, ReactNode][] = [
  ['md (valeur 0,6)', <Meter value={0.6} />],
  ['lg', <Meter size="lg" value={0.6} />],
  ['sm', <Meter size="sm" value={0.6} />],
  ['xs', <Meter size="xs" value={0.6} />],
  ['soft', <Meter tone="soft" value={0.45} />],
  [
    '--meter-fill-radius',
    <Meter tone="soft" value={0.45} style={cssVars({ 'meter-fill-radius': 'var(--radius-pill)' })} />,
  ],
  ['ok', <Meter tone="ok" value={0.8} />],
  ['warn', <Meter tone="warn" value={0.5} />],
  ['danger', <Meter tone="danger" value={0.15} />],
  ['vide', <Meter value={0} />],
  ['plein', <Meter value={1} />],
  [
    'segments (oui / non)',
    <Meter
      size="sm"
      segments={[
        { value: 0.5, tone: 'ok' },
        { value: 0.25, tone: 'danger' },
      ]}
    />,
  ],
  [
    'rythme et courbe (--meter-speed, --meter-ease)',
    <Meter
      size="sm"
      segments={[
        { value: 0.5, tone: 'ok' },
        { value: 0.25, tone: 'danger' },
      ]}
      style={cssVars({ 'meter-speed': '0.3s', 'meter-ease': 'ease' })}
    />,
  ],
  ['paliers 1 / 3', <Meter size="xs" steps={3} value={1 / 3} thresholds={[...STRENGTH]} />],
  ['paliers 2 / 3', <Meter size="xs" steps={3} value={2 / 3} thresholds={[...STRENGTH]} />],
  ['paliers 3 / 3', <Meter size="xs" steps={3} value={1} thresholds={[...STRENGTH]} />],
  ['label (role="meter")', <Meter value={0.72} label="Réponses reçues" />],
];

export default function Meters() {
  return (
    <dl className="kit-list">
      {rows.map(([name, meter]) => (
        <Fragment key={name}>
          <dt>{name}</dt>
          <dd>{meter}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
