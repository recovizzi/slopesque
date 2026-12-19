// The duration formatters (time.ts), and the proof that each screen still writes its durations exactly as before:
// every caller's old formatter, copied verbatim from main (84fc6fa), is compared to the call that replaced it, on a
// sweep of durations, and its own examples are pinned.
import { describe, expect, test } from 'vitest';
import { formatDuration, wholeSeconds } from './time';

// ---- the old formatters, verbatim (the reference: they are no longer in the app)
/** features/poll/model.ts `fmtLeft` (the timer of the Sondage's stage, removed since: the 'long' format's reference). */
function pollFmtLeft(ms: number) {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')} min` : `${m}:${String(s % 60).padStart(2, '0')}`;
}
/** features/poll/model.ts `fmtLeftShort` (a poll of the chat). */
function pollFmtLeftShort(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
}
/** features/vote/model.ts `fmtLeft` (a vote in the chat: same name as the poll's, another result). */
const voteFmtLeft = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
/** features/cards/model.ts `fmtClock` (a card table's clock). */
function cardsFmtClock(ms: number) {
  const s = Math.floor(Math.max(0, ms) / 1000),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60),
    p = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`;
}
/** features/cards/coinche/model.ts `secondsLeft` (the Coinche's next deal), shown as React shows a number. */
const coincheSecondsLeft = (at: number, now: number, skew: number) => Math.max(0, Math.ceil((at - now - skew) / 1000));
/** features/disk/DiskStage.tsx, written in the markup: `{Math.ceil(left / 1000)} s` (left already ≥ 0). */
const diskLeft = (left: number) => `${Math.ceil(left / 1000)} s`;

/** Durations around every boundary (0, a second, a minute, an hour, 10 h), and a few negative ones. */
const SWEEP = [
  ...[-61_000, -5000, -1000, -999, -400, -1, 0, 1, 400, 999, 1000, 1001, 1999, 41_200, 59_000, 59_001, 59_999, 60_000],
  ...[60_001, 61_000, 65_900, 119_999, 245_000, 599_999, 3_599_000, 3_599_001, 3_600_000, 3_600_001, 3_725_000],
  ...[3_659_999, 7_500_000, 35_999_999, 36_000_000, 86_399_000, 90_061_500],
  ...Array.from({ length: 400 }, (_, i) => i * 9_137 + (i % 7) * 113), // 0 → about an hour, off the round values
  ...Array.from({ length: 100 }, (_, i) => 3_000_000 + i * 97_003), // around and past an hour
];
const sameAs = (old: (ms: number) => string, now: (ms: number) => string, sweep = SWEEP) => {
  for (const ms of sweep) expect([ms, now(ms)]).toEqual([ms, old(ms)]);
};

describe('each caller writes its durations exactly as before', () => {
  test("'long' (the former Sondage stage's), on a time left ≥ 0", () => {
    sameAs(
      pollFmtLeft,
      ms => formatDuration(ms, 'long'),
      SWEEP.filter(ms => ms >= 0),
    );
    expect(formatDuration(41_200, 'long')).toBe('42 s');
    expect(formatDuration(245_000, 'long')).toBe('4:05');
    expect(formatDuration(7_500_000, 'long')).toBe('2 h 05 min');
    expect(formatDuration(0, 'long')).toBe('0 s');
  });
  test("a poll in the chat (PollCard): 'short'", () => {
    sameAs(pollFmtLeftShort, ms => formatDuration(ms, 'short'));
    expect(formatDuration(245_000, 'short')).toBe('4:05');
    expect(formatDuration(7_500_000, 'short')).toBe('2 h 05');
    expect(formatDuration(-3000, 'short')).toBe('0:00');
  });
  test("a vote in the chat (Vote): 'short' without hours", () => {
    sameAs(voteFmtLeft, ms => formatDuration(ms, 'short', { hours: false }));
    expect(formatDuration(61_000, 'short', { hours: false })).toBe('1:01');
    expect(formatDuration(999, 'short', { hours: false })).toBe('0:01');
    expect(formatDuration(-5000, 'short', { hours: false })).toBe('0:00');
    expect(formatDuration(7_500_000, 'short', { hours: false })).toBe('125:00');
  });
  test("a card table's clock (TableHead): 'clock', rounded down", () => {
    sameAs(cardsFmtClock, ms => formatDuration(ms, 'clock', { round: 'down' }));
    expect(formatDuration(0, 'clock', { round: 'down' })).toBe('00:00');
    expect(formatDuration(-400, 'clock', { round: 'down' })).toBe('00:00');
    expect(formatDuration(65_900, 'clock', { round: 'down' })).toBe('01:05');
    expect(formatDuration(3_725_000, 'clock', { round: 'down' })).toBe('1:02:05');
  });
  test("the Coinche's next deal (CoincheMiddle): 'seconds' without its unit, the skew taken off before", () => {
    // before: secondsLeft(at, now, skew); now: the server's time (now + skew) taken off `at`
    for (const [at, now, skew] of [
      [10_000, 4_000, 0],
      [10_000, 4_100, 0],
      [10_000, 4_000, 1_000],
      [10_000, 4_000, -1_000],
      [1_000, 5_000, 0],
      [10_000, 9_999, 0],
      [10_000, 10_000, 0],
      [1_700_000_015_000, 1_700_000_000_250, -37],
    ])
      expect(formatDuration(at - (now + skew), 'seconds', { unit: false })).toBe(
        String(coincheSecondsLeft(at, now, skew)),
      );
    sameAs(
      ms => String(coincheSecondsLeft(ms, 0, 0)),
      ms => formatDuration(ms, 'seconds', { unit: false }),
    );
  });
  test("the Demi-disque's answer time (DiskStage): 'seconds', on a time left ≥ 0", () => {
    sameAs(
      diskLeft,
      ms => formatDuration(ms, 'seconds'),
      SWEEP.filter(ms => ms >= 0),
    );
    expect(formatDuration(4_200, 'seconds')).toBe('5 s');
    expect(formatDuration(90_000, 'seconds')).toBe('90 s');
  });
});

describe('formatDuration', () => {
  test('a time left rounds up, a time spent rounds down, never below 0', () => {
    expect(wholeSeconds(200)).toBe(1);
    expect(wholeSeconds(1_999, 'down')).toBe(1);
    expect(wholeSeconds(-200)).toBe(0);
    expect(wholeSeconds(-2_000, 'down')).toBe(0);
    expect(formatDuration(59_200, 'long')).toBe('1:00'); // 59.2 s left: a whole minute
    expect(formatDuration(59_200, 'clock')).toBe('01:00');
    expect(formatDuration(59_200, 'clock', { round: 'down' })).toBe('00:59');
  });
  test('every format, around an hour', () => {
    const at = (ms: number) =>
      (['seconds', 'short', 'long', 'clock'] as const).map(f => formatDuration(ms, f, { round: 'down' }));
    expect(at(3_599_000)).toEqual(['3599 s', '59:59', '59:59', '59:59']);
    expect(at(3_600_000)).toEqual(['3600 s', '1 h 00', '1 h 00 min', '1:00:00']);
    expect(at(36_061_000)).toEqual(['36061 s', '10 h 01', '10 h 01 min', '10:01:01']);
  });

  test("'nearest' rounds a length to the closest second", () => {
    const at = (ms: number) => formatDuration(ms, 'short', { round: 'nearest', hours: false });
    expect([0, 400, 500, 59_500, 3_725_400, -3000].map(at)).toEqual(['0:00', '0:00', '0:01', '1:00', '62:05', '0:00']);
    expect(formatDuration(1_499, 'seconds', { round: 'nearest' })).toBe('1 s');
    expect(formatDuration(1_500, 'seconds', { round: 'nearest' })).toBe('2 s');
  });
});
