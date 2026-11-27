// @vitest-environment happy-dom
// The server's time (hooks.ts): this device's clock corrected by the skew measured at the handshake, refreshed while on.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useClockSkew, useServerNow } from './hooks';
import { useStore } from './store';

const T0 = new Date('2026-11-27T12:00:00Z').getTime();
beforeEach(() => vi.useFakeTimers({ now: T0 }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  useStore.setState({ clockSkew: 0 });
});

function Now({ on = true }: { on?: boolean }) {
  return (
    <p>
      {useServerNow(1000, on) - T0} {useClockSkew()}
    </p>
  );
}

test('useServerNow: my time + the skew, refreshed every second; useClockSkew: the skew alone', () => {
  useStore.setState({ clockSkew: 1_500 });
  render(<Now />);
  expect(screen.getByText('1500 1500')).toBeTruthy();
  act(() => void vi.advanceTimersByTime(2_000));
  expect(screen.getByText('3500 1500')).toBeTruthy();
  act(() => useStore.setState({ clockSkew: -200 }));
  expect(screen.getByText('1800 -200')).toBeTruthy();
});

test('off: not refreshed', () => {
  render(<Now on={false} />);
  act(() => void vi.advanceTimersByTime(2_000));
  expect(screen.getByText('0 0')).toBeTruthy();
});
