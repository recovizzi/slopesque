// A bar that measures (`.meter`): a value from 0 to 1 (a time left, a share of the answers), stacked parts (the yes and
// the no of a vote), or a level in separate blocks (a code's strength). The Timer is one, with its text over it.
//   value       0 → 1 (clamped), the part filled
//   segments    instead of `value`: parts side by side, each its share (0 → 1 of the whole) and its own tone
//   steps       the bar in `steps` blocks: the first round(value × steps) lit (.is-lit), the others empty
//   tone        the fill's colour: 'accent' (default), 'soft' (the accent, faded), 'ok', 'warn', 'danger', or 'custom'
//               (no colour of its own: --meter-color, set by the feature on its own class)
//   thresholds  the tone by level: the tone of the highest `from` ≤ value, else `tone` — a code's strength:
//               [{ from: 0, tone: 'danger' }, { from: 0.5, tone: 'warn' }, { from: 1, tone: 'ok' }]
//   size        its height: 'xs' 5 px, 'sm' 6 px, 'md' 12 px (default), 'lg' 22 px (the Timer)
//   label       what it measures: role="meter", its value in %; without one it is aria-hidden (a text next to it, or
//               over it, already says the value)
// Classes: .meter, its size and tone (.meter.lg, .meter.danger), .meter.steps; parts .meter-fill (one per value or
// part, its tone on it), .meter-step (one per block). CSS custom properties (meter.css): --meter-color (the fill),
// --meter-track (the empty part), --meter-height, --meter-fill-opacity (1), --meter-fill-radius (0: square, cut by the
// track's round ends), --meter-speed (how fast the fill follows its value: --duration), --meter-ease (its easing: linear); --p (a fill's share) is set by
// the component.
import type { ComponentProps } from 'react';
import { cls, cssVars } from '../cls';

export type MeterTone = 'accent' | 'soft' | 'ok' | 'warn' | 'danger' | 'custom';

export interface MeterProps extends Omit<ComponentProps<'div'>, 'children'> {
  value?: number;
  segments?: { value: number; tone: MeterTone }[];
  steps?: number;
  tone?: MeterTone;
  thresholds?: { from: number; tone: MeterTone }[];
  size?: 'xs' | 'sm' | 'md' | 'lg';
  label?: string;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** The tone of a value: the one of the highest threshold it reaches, else the meter's own. */
const meterTone = (v: number, tone: MeterTone, thresholds: MeterProps['thresholds'] = []) =>
  thresholds.reduce<{ from: number; tone: MeterTone } | null>(
    (best, t) => (v >= t.from && (!best || t.from >= best.from) ? t : best),
    null,
  )?.tone ?? tone;
/** The class of a tone ('accent' is the default colour: no class). */
const toneClass = (t: MeterTone) => (t === 'accent' ? null : t);

export function Meter({
  value = 0,
  segments,
  steps,
  tone = 'accent',
  thresholds,
  size = 'md',
  label,
  className,
  ...rest
}: MeterProps) {
  const v = clamp(segments ? segments.reduce((sum, s) => sum + s.value, 0) : value),
    lit = steps ? Math.round(v * steps) : 0;
  const a11y = label
    ? {
        role: 'meter',
        'aria-label': label,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(v * 100),
      }
    : { 'aria-hidden': true };
  let parts;
  if (steps)
    parts = Array.from({ length: steps }, (_, i) => (
      <span key={i} className={cls('meter-step', i < lit && 'is-lit')} />
    ));
  else if (segments)
    parts = segments.map((s, i) => (
      <span key={i} className={cls('meter-fill', toneClass(s.tone))} style={cssVars({ p: clamp(s.value) })} />
    ));
  else parts = <span className="meter-fill" style={cssVars({ p: v })} />;
  return (
    <div
      className={cls(
        'meter',
        size !== 'md' && size,
        !!steps && 'steps',
        !segments && toneClass(meterTone(v, tone, thresholds)),
        className,
      )}
      {...a11y}
      {...rest}
    >
      {parts}
    </div>
  );
}
