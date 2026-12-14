// A gain's course in time, pure: points joined by straight lines, the value held before the first and after the last
// (what `linearRampToValueAtTime` does). The virtual mixer of the test mode keeps one per gain and reads it at its
// clock; the tests check the fades and the ducking on it.

export interface Point {
  /** Milliseconds of the mixer's clock. */
  t: number;
  v: number;
}
export type Automation = readonly Point[];

export const constant = (v: number): Automation => [{ t: 0, v }];

export function valueAt(a: Automation, t: number): number {
  let i = -1;
  while (i + 1 < a.length && a[i + 1]!.t <= t) i++;
  const prev = a[i];
  const next = a[i + 1];
  if (!prev) return next?.v ?? 0;
  if (!next) return prev.v;
  return prev.v + ((next.v - prev.v) * (t - prev.t)) / (next.t - prev.t);
}

/** From `now`, a straight line to `value` in `ms` (0: at once); what was planned after `now` is dropped. */
export function rampTo(a: Automation, now: number, value: number, ms: number): Automation {
  const from = valueAt(a, now);
  const kept = a.filter(p => p.t < now);
  return [...kept, { t: now, v: from }, { t: now + Math.max(0, ms), v: value }];
}
