// @vitest-environment happy-dom
// Countdown and Elapsed: each one counts by itself (simulated timers), corrected by the server's skew, and stops.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Countdown, Elapsed } from '..';

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-11-27T12:00:00Z') }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

describe('Countdown', () => {
  test('2 min from its end, 61 s later: « 0:59 » (short)', () => {
    render(<Countdown deadline={Date.now() + 120_000} format="short" />);
    expect(screen.getByRole('timer').textContent).toBe('2:00');
    tick(61_000);
    expect(screen.getByRole('timer').textContent).toBe('0:59');
  });
  test("the skew: the deadline is the server's time (here a second ahead of this device)", () => {
    render(<Countdown deadline={Date.now() + 10_000} skew={1_000} format="seconds" />);
    expect(screen.getByRole('timer').textContent).toBe('9 s');
  });
  test('its format and options, its class and attributes', () => {
    render(
      <Countdown
        deadline={Date.now() + 6_000}
        format="seconds"
        unit={false}
        className="vote-left"
        title="Temps restant"
        data-countdown="1"
      />,
    );
    const el = screen.getByRole('timer');
    expect(el.outerHTML).toBe(
      '<span role="timer" class="countdown vote-left" title="Temps restant" data-countdown="1">6</span>',
    );
  });
  test('at 0 it stops counting: no timer left running', () => {
    render(<Countdown deadline={Date.now() + 2_500} />);
    expect(vi.getTimerCount()).toBe(1);
    tick(3_000);
    expect(screen.getByRole('timer').textContent).toBe('0:00');
    expect(vi.getTimerCount()).toBe(0);
  });
  test('every: drawn again as often as asked', () => {
    render(<Countdown deadline={Date.now() + 1_500} format="seconds" every={200} />);
    expect(screen.getByRole('timer').textContent).toBe('2 s');
    tick(600);
    expect(screen.getByRole('timer').textContent).toBe('1 s');
  });
  test('off: it stays as it is, with no timer; unmounted: its timer is cleared', () => {
    const { unmount } = render(<Countdown deadline={Date.now() + 10_000} on={false} />);
    expect(vi.getTimerCount()).toBe(0);
    tick(3_000);
    expect(screen.getByRole('timer').textContent).toBe('0:10');
    unmount();
    render(<Countdown deadline={Date.now() + 10_000} />);
    expect(vi.getTimerCount()).toBe(1);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Elapsed', () => {
  test('a clock that counts up, rounded down', () => {
    render(<Elapsed since={Date.now() - 64_400} className="cg-clock" />);
    const el = screen.getByRole('timer');
    expect(el.className).toBe('elapsed cg-clock');
    expect(el.textContent).toBe('01:04');
    tick(1_000);
    expect(el.textContent).toBe('01:05');
  });
  test('the skew, another format, and off', () => {
    render(<Elapsed since={Date.now() - 3_000} skew={2_000} format="seconds" on={false} />);
    expect(screen.getByRole('timer').textContent).toBe('5 s');
    expect(vi.getTimerCount()).toBe(0);
  });
});
