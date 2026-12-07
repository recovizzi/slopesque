// @vitest-environment happy-dom
// Who is there (presence.ts): the panel hidden lets go of the server after 30 s, not before; shown again before that,
// nothing happened; shown again after, it connects again — with a code, and no fatal reason.
import { PRESENCE } from '@slopesque/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let isAway = false;
const away = vi.hoisted(() => ({ listeners: [] as (() => void)[] }));
vi.mock('../lib/panel-shown', () => ({
  away: () => isAway,
  onAway: (f: () => void) => (away.listeners.push(f), () => void away.listeners.splice(away.listeners.indexOf(f), 1)),
}));
const connect = vi.hoisted(() => vi.fn());
const disconnect = vi.hoisted(() => vi.fn());
vi.mock('./net', () => ({ connect, disconnect }));

const { keepConnectedWhileShown } = await import('./presence');
const { useStore } = await import('./store');
const change = (to: boolean) => {
  isAway = to;
  away.listeners.forEach(f => f());
};

let stop = () => {};
beforeEach(() => {
  vi.useFakeTimers();
  isAway = false;
  connect.mockReset();
  disconnect.mockReset();
  useStore.setState({ conn: 'ok', fatal: null });
  useStore.getState().setDevice({ code: 'CODE-TEST' });
  stop = keepConnectedWhileShown();
});
afterEach(() => {
  stop();
  vi.useRealTimers();
});

test('hidden for 30 s: let go; not a moment before', () => {
  change(true);
  vi.advanceTimersByTime(PRESENCE.hiddenTabMs - 1);
  expect(disconnect).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(disconnect).toHaveBeenCalledTimes(1);
});

test('shown again in time: nothing lets go, nothing reconnects', () => {
  change(true);
  vi.advanceTimersByTime(10_000);
  change(false);
  vi.advanceTimersByTime(PRESENCE.hiddenTabMs);
  expect([disconnect.mock.calls.length, connect.mock.calls.length]).toEqual([0, 0]);
});

test('shown again once let go: connected again, with a code and no fatal reason', () => {
  change(true);
  vi.advanceTimersByTime(PRESENCE.hiddenTabMs);
  useStore.setState({ conn: 'idle' }); // what disconnect() does
  change(false);
  expect(connect).toHaveBeenCalledTimes(1);
});

test('not reconnected: no code, a fatal reason, or still connected', () => {
  useStore.setState({ conn: 'idle', fatal: 'outdated' });
  change(true);
  change(false);
  useStore.setState({ fatal: null, conn: 'ok' });
  change(true);
  change(false);
  useStore.getState().setDevice({ code: '' });
  useStore.setState({ conn: 'idle' });
  change(true);
  change(false);
  expect(connect).not.toHaveBeenCalled();
});

test('a visibility event that changes nothing is ignored; stopped, it listens no more', () => {
  away.listeners.forEach(f => f());
  vi.advanceTimersByTime(60_000);
  expect(disconnect).not.toHaveBeenCalled();
  stop();
  expect(away.listeners).toHaveLength(0);
});
