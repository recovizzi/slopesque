// @vitest-environment happy-dom
// Time: Timer shows what is left (its Meter, urgent in red), and useNow refreshes the time while it is on.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Timer, useNow } from '..';
import { outline } from '../../testing/outline';

beforeEach(() => vi.useFakeTimers({ now: new Date('2026-11-27T12:00:00Z') }));
afterEach(() => {
  vi.useRealTimers();
});

/** A round of 30 s that ends at `end`: what a feature does with useNow and Timer. */
function Round({ end, on = true }: { end: number; on?: boolean }) {
  const now = useNow(1000, on),
    left = Math.max(0, end - now);
  return (
    <Timer ratio={left / 30_000} urgent={left < 5_000}>
      {`${Math.ceil(left / 1000)} s`}
    </Timer>
  );
}

describe('Timer and useNow', () => {
  test('the time left goes down every second, and turns urgent', () => {
    render(<Round end={Date.now() + 6_000} />);
    expect(screen.getByText('6 s')).toBeTruthy();
    const timer = document.querySelector('.timer')!;
    expect(timer.classList.contains('urgent')).toBe(false);
    act(() => void vi.advanceTimersByTime(2_000));
    expect(screen.getByText('4 s')).toBeTruthy();
    expect(timer.classList.contains('urgent')).toBe(true);
    expect(timer.querySelector('.meter')!.classList.contains('danger')).toBe(true); // the bar in red
    expect((document.querySelector('.timer .meter-fill') as HTMLElement).style.getPropertyValue('--p')).toBe(
      String(4_000 / 30_000),
    );
  });
  test('stops at 0', () => {
    render(<Round end={Date.now() + 1_000} />);
    act(() => void vi.advanceTimersByTime(5_000));
    expect(screen.getByText('0 s')).toBeTruthy();
  });
  test('off: the time is not refreshed (no timer left running)', () => {
    render(<Round end={Date.now() + 10_000} on={false} />);
    expect(vi.getTimerCount()).toBe(0);
    act(() => void vi.advanceTimersByTime(3_000));
    expect(screen.getByText('10 s')).toBeTruthy();
  });
  test('unmounted: its timer is cleared', () => {
    const { unmount } = render(<Round end={Date.now() + 10_000} />);
    expect(vi.getTimerCount()).toBe(1);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});

test('Timer: a bar and its text, urgent in red', () => {
  expect(
    outline(
      <Timer ratio={0.5} urgent>
        3 s
      </Timer>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['timer', 'urgent'],
    children: [
      {
        tag: 'div',
        classes: ['danger', 'lg', 'meter', 'timer-bar'],
        attrs: { 'aria-hidden': 'true' },
        children: [{ tag: 'span', classes: ['meter-fill'], attrs: { style: '--p:0.5' } }],
      },
      { tag: 'span', classes: ['timer-text'], children: ['3 s'] },
    ],
  });
});
