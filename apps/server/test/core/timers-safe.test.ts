// A room's timers never crash the server (safely.ts): a dependency that throws inside the Roulette's spin, the poll's
// time, a vote's time or a presence grace is logged (room, what failed), never an unhandled rejection, and the room's
// state stays sensible; a room deleted meanwhile is skipped quietly. @nestjs/testing, fake timers, no database.
import { Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRESENCE } from '@slopesque/shared';
import { VOTE_MS, type Vote } from '@slopesque/engines';
import { PollActivity } from '../../src/activities/poll/poll.service.js';
import { ChatPolls } from '../../src/activities/poll/chat-poll.service.js';
import { PollDrafts } from '../../src/activities/poll/poll-drafts.service.js';
import { WheelActivity } from '../../src/activities/wheel/wheel.service.js';
import { MediaService } from '../../src/media/media.service.js';
import { RoomLibrary } from '../../src/chat/library.service.js';
import { ChatService } from '../../src/chat/chat.service.js';
import { Activities } from '../../src/rooms/activities.service.js';
import { ActivitySwitch } from '../../src/rooms/activity-switch.service.js';
import { Presence } from '../../src/rooms/presence.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomHost } from '../../src/rooms/room-host.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Votes } from '../../src/rooms/votes.service.js';
import { loggedErrors, unhandledDuring } from '../cards/fixture.js';
import { account, playing, room, socket } from './fixtures.js';

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] }));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const boom = (what: string) => async (): Promise<void> => {
  throw new Error(what);
};
/** The registry as the timers read it: the room is played until `gone` is set. */
function registry(rt: RoomRt, extra: object = {}) {
  const state = { gone: false };
  return {
    state,
    value: {
      isLive: (r: RoomRt) => !state.gone && r === rt,
      get: () => rt,
      all: () => [rt],
      connected: () => ['a', 'b'],
      saveRules: async (..._args: unknown[]): Promise<void> => {},
      ...extra,
    },
  };
}
const where = (rt: RoomRt) => `room ${rt.room.key} (${rt.room.id}): `;

describe('the Roulette’s spin', () => {
  async function spun() {
    const rt = playing(room({ hostId: 'a' })),
      reg = registry(rt);
    const events = { emit: vi.fn() };
    const module = await Test.createTestingModule({
      providers: [
        WheelActivity,
        { provide: RoomRegistry, useValue: reg.value },
        { provide: RoomEvents, useValue: events },
        { provide: ActivitySwitch, useValue: { enter: async () => {} } },
        { provide: RoomVoice, useValue: { say: async () => {} } },
      ],
    }).compile();
    const wheel = module.get(WheelActivity);
    wheel.init(rt);
    rt.slots.wheel.items = [
      { label: 'x', weight: '1' },
      { label: 'y', weight: '1' },
    ];
    await wheel.spin(rt, 'a');
    reg.value.saveRules = boom('the database is gone');
    return { rt, reg, events };
  }

  it('a failing save is logged, nothing unhandled, the result still shown', async () => {
    const { rt, events } = await spun(),
      errors = loggedErrors();
    events.emit.mockClear();
    const unhandled = await unhandledDuring(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(unhandled).toEqual([]);
    expect(errors.mock.calls.map(c => String(c[0]))).toEqual([
      `${where(rt)}the wheel stop failed: the database is gone`,
    ]);
    expect(rt.slots.wheel.phase).toBe('result');
    expect(events.emit).toHaveBeenCalledOnce();
  });

  it('a room deleted meanwhile: skipped, nothing logged as an error', async () => {
    const { reg } = await spun(),
      errors = loggedErrors(),
      info = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    reg.state.gone = true;
    expect(await unhandledDuring(async () => void (await vi.advanceTimersByTimeAsync(60_000)))).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    expect(info.mock.calls.map(c => String(c[0])).some(l => l.includes('skipped, the room was deleted'))).toBe(true);
  });
});

describe('the poll’s time', () => {
  it('a failing close is logged, nothing unhandled, the results still shown', async () => {
    const rt = playing(room({ hostId: 'a' })),
      reg = registry(rt);
    let lives = 0;
    const events = { emitEach: vi.fn(async () => {}) };
    const module = await Test.createTestingModule({
      providers: [
        PollActivity,
        PollDrafts,
        {
          provide: RoomRegistry,
          useValue: {
            ...reg.value,
            saveRules: async () => {},
            setLive: async () => {
              if (lives++) throw new Error('the database is gone'); // the opening goes, the closing fails
            },
          },
        },
        { provide: RoomEvents, useValue: events },
        { provide: ChatPolls, useValue: {} },
        { provide: MediaService, useValue: { keepFor: async () => {} } },
        { provide: RoomLibrary, useValue: {} },
        { provide: ActivitySwitch, useValue: { enter: async () => {} } },
        { provide: RoomMembers, useValue: { playing: async () => new Set<string>() } },
        { provide: RoomVoice, useValue: { say: async () => {} } },
      ],
    }).compile();
    const poll = module.get(PollActivity);
    poll.init(rt);
    await poll.publish(rt, 'a', { kind: 'free', question: 'Q ?', choices: [], pics: [] });
    expect(rt.slots.poll.phase).toBe('open');
    const errors = loggedErrors();
    events.emitEach.mockClear();
    const unhandled = await unhandledDuring(async () => {
      await vi.advanceTimersByTimeAsync(rt.slots.poll.seconds * 1000 + 1);
    });
    expect(unhandled).toEqual([]);
    expect(errors.mock.calls.map(c => String(c[0]))).toEqual([
      `${where(rt)}the poll close failed: the database is gone`,
    ]);
    expect(rt.slots.poll.phase).toBe('results');
    expect(events.emitEach).toHaveBeenCalledOnce();
  });
});

describe('a vote’s time', () => {
  it('a failing finish is logged, nothing unhandled, the vote cleaned up', async () => {
    const rt = playing(),
      reg = registry(rt);
    const chat = {
      sendVote: async () => ({ id: 7, message: { id: 7 } }),
      updateVote: boom('the database is gone'),
      cancelOpenVotes: async () => {},
    };
    const module = await Test.createTestingModule({
      providers: [
        Votes,
        { provide: ChatService, useValue: chat },
        { provide: RoomRegistry, useValue: reg.value },
        { provide: RoomEvents, useValue: { emit: vi.fn() } },
      ],
    }).compile();
    await module
      .get(Votes)
      .launch(rt, { kind: 'activity', by: 'a', label: 'propose' } satisfies Omit<
        Vote,
        'yes' | 'no' | 'voters' | 'ends'
      >);
    expect(rt.vote).not.toBeNull();
    const errors = loggedErrors();
    const unhandled = await unhandledDuring(async () => {
      await vi.advanceTimersByTimeAsync(VOTE_MS + 1);
    });
    expect(unhandled).toEqual([]);
    expect(errors.mock.calls.map(c => String(c[0]))).toEqual([
      `${where(rt)}the vote finish failed: the database is gone`,
    ]);
    expect(rt.vote).toBeNull();
  });
});

describe('a presence grace', () => {
  it('failing steps are each logged, nothing unhandled, the player is away', async () => {
    const rt = playing(),
      ana = account('Ana'),
      s = socket(ana),
      reg = registry(rt);
    const members = {
      enroll: async () => true,
      emit: vi.fn(boom('the sockets are gone')),
      seen: vi.fn(boom('the database is gone')),
    };
    const left = vi.fn(boom('an activity is gone'));
    const module = await Test.createTestingModule({
      providers: [
        Presence,
        { provide: RoomRegistry, useValue: reg.value },
        { provide: RoomMembers, useValue: members },
        { provide: RoomHost, useValue: { set: async () => {} } },
        { provide: RoomVoice, useValue: { say: async () => {} } },
        { provide: Activities, useValue: { all: () => [{ left }] } },
      ],
    }).compile();
    const presence = module.get(Presence);
    rt.room = { ...rt.room, hostId: ana.id };
    members.emit.mockResolvedValueOnce(undefined);
    await presence.enter(s, rt);
    const errors = loggedErrors();
    presence.leave(s);
    const unhandled = await unhandledDuring(async () => {
      await vi.advanceTimersByTimeAsync(PRESENCE.graceMs + 1);
    });
    expect(unhandled).toEqual([]);
    expect(errors.mock.calls.map(c => String(c[0])).sort()).toEqual([
      `${where(rt)}an activity noticing he left (${ana.id}) failed: an activity is gone`,
      `${where(rt)}noting when he was last seen (${ana.id}) failed: the database is gone`,
      `${where(rt)}telling he is away (${ana.id}) failed: the sockets are gone`,
    ]);
    expect(rt.members.get(ana.id)?.awaySince).not.toBeNull();
  });
});
