// Durations as the panel writes them (a time left, a time spent): the one set of formatters, without React or the DOM
// (time.test.ts). Each screen keeps its own way of writing a duration through the format and its options:
//   'seconds'  « 42 s » — whole seconds, never minutes (`unit: false`: « 42 », the word written around it)
//   'short'    « 4:05 », then « 2 h 05 » from an hour (`hours: false`: « 125:00 », minutes past 59)
//   'long'     « 42 s » under a minute, « 4:05 », then « 2 h 05 min » from an hour
//   'clock'    a stopwatch: « 01:05 », then « 1:02:05 » from an hour
// A duration is never below 0. A time left rounds up (`round: 'up'`, the default: 0.2 s left still reads « 1 s »,
// « 0 » only when it is over); a time spent rounds down (`round: 'down'`: a game started 0.9 s ago reads « 00:00 »); a measured length rounds to the nearest second (`round: 'nearest'`: 0.5 reads « 1 »).

export type DurationFormat = 'seconds' | 'short' | 'long' | 'clock';

export interface DurationOptions {
  /** 'up' (a time left, the default), 'down' (a time spent) or 'nearest' (a length). */
  round?: 'up' | 'down' | 'nearest';
  /** 'seconds': the « s » after the number (default true). */
  unit?: boolean;
  /** 'short': from an hour, « 2 h 05 » (default true); false keeps counting minutes (« 125:00 »). */
  hours?: boolean;
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Whole seconds in `ms` (never below 0), rounded up, down or to the nearest. */
export function wholeSeconds(ms: number, round: DurationOptions['round'] = 'up') {
  const f = round === 'down' ? Math.floor : round === 'nearest' ? Math.round : Math.ceil;
  return Math.max(0, f(ms / 1000));
}

/** `ms` written in `format` (see the head of this file). */
export function formatDuration(ms: number, format: DurationFormat, o: DurationOptions = {}) {
  const s = wholeSeconds(ms, o.round),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    sec = s % 60;
  switch (format) {
    case 'seconds':
      return o.unit === false ? String(s) : `${s} s`;
    case 'short':
      return h && o.hours !== false ? `${h} h ${pad(m)}` : `${Math.floor(s / 60)}:${pad(sec)}`;
    case 'long':
      return s < 60 ? `${s} s` : h ? `${h} h ${pad(m)} min` : `${m}:${pad(sec)}`;
    case 'clock':
      return h ? `${h}:${pad(m)}:${pad(sec)}` : `${pad(m)}:${pad(sec)}`;
  }
}
