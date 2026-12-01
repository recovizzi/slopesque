// A module destroy leaves no room timer running (the database is closing): the Demi-disque's round, the poll, the chat
// polls and the Roulette's spin clear theirs, as the card table, the presence and the votes do. No database.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DiskActivity } from '../../src/activities/disk/disk.service.js';
import { ChatPolls } from '../../src/activities/poll/chat-poll.service.js';
import { PollActivity } from '../../src/activities/poll/poll.service.js';
import { WheelActivity } from '../../src/activities/wheel/wheel.service.js';
import { playing } from './fixtures.js';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

/** A service with only the registry it reads at destroy (its other dependencies are not used there). */
function bare<T extends object>(type: { prototype: T }, rts: unknown[]): T {
  return Object.assign(Object.create(type.prototype) as T, { rooms: { all: () => rts } });
}

describe('onModuleDestroy', () => {
  it('clears the Demi-disque, poll and Roulette timers', () => {
    const fired = vi.fn(),
      rt = playing();
    const timer = () => setTimeout(fired, 1000);
    Object.assign(rt.slots, {
      disk: { state: {}, timer: timer() },
      poll: { timer: timer() },
      wheel: { timer: timer() },
    });
    bare(DiskActivity, [rt]).onModuleDestroy();
    bare(PollActivity, [rt]).onModuleDestroy();
    bare(WheelActivity, [rt]).onModuleDestroy();
    vi.advanceTimersByTime(2000);
    expect(fired).not.toHaveBeenCalled();
  });

  it('clears every chat poll timer (kept by the service, whatever the room), and skips a room without the activity', () => {
    const fired = vi.fn();
    const service = Object.create(ChatPolls.prototype) as ChatPolls;
    Object.assign(service, {
      open: new Map([
        [1, { roomId: 'r1', cp: {}, timer: setTimeout(fired, 1000) }],
        [2, { roomId: 'r2', cp: {}, timer: setTimeout(fired, 1000) }],
      ]),
    });
    service.onModuleDestroy();
    vi.advanceTimersByTime(2000);
    expect(fired).not.toHaveBeenCalled();
    const empty = [playing()];
    expect(() => bare(DiskActivity, empty).onModuleDestroy()).not.toThrow();
    expect(() => bare(PollActivity, empty).onModuleDestroy()).not.toThrow();
    expect(() => bare(WheelActivity, empty).onModuleDestroy()).not.toThrow();
  });
});
