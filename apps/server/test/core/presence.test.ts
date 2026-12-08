// Who is in a room (Presence), with @nestjs/testing and fake timers: the first join (his row, the host of a new room,
// « rejoint le salon »), the 15 s grace after his last connection left (PRESENCE_GRACE_MS: another one), coming back
// within it.
import { Test } from '@nestjs/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PRESENCE } from '@slopesque/shared';
import { ENV } from '../../src/config/config.module.js';
import { Activities } from '../../src/rooms/activities.service.js';
import { Presence } from '../../src/rooms/hub/presence.service.js';
import { RoomHost } from '../../src/rooms/hub/room-host.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { account, playing, room, socket } from './fixtures.js';

async function setup(rt: RoomRt, known: Set<string> = new Set(), graceMs: number = PRESENCE.graceMs) {
  const members = {
    enroll: vi.fn(async (_room: string, a: { id: string }) => known.has(a.id)),
    emit: vi.fn(async (_rt: RoomRt, _id: string) => {}),
    seen: vi.fn(async (_room: string, _id: string, _at?: Date) => {}),
  };
  const host = {
    set: vi.fn(async (r: RoomRt, to: string) => {
      r.room = { ...r.room, hostId: to };
    }),
  };
  const voice = { say: vi.fn(async (_rt: RoomRt, _text: string, _general?: boolean) => {}) };
  const left = vi.fn(async (_rt: RoomRt, _id: string) => {});
  const module = await Test.createTestingModule({
    providers: [
      Presence,
      { provide: ENV, useValue: { PRESENCE_GRACE_MS: graceMs } },
      {
        provide: RoomRegistry,
        useValue: { get: (id: string) => (id === rt.room.id ? rt : undefined), all: () => [rt] },
      },
      { provide: RoomMembers, useValue: members },
      { provide: RoomHost, useValue: host },
      { provide: RoomVoice, useValue: voice },
      { provide: Activities, useValue: { all: () => [{ left }] } },
    ],
  }).compile();
  return { presence: module.get(Presence), members, host, voice, left };
}

describe('Presence', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a first join: his row, the host of a new room, said in the chat', async () => {
    const rt = playing(),
      ana = account('Ana'),
      s = socket(ana);
    const { presence, members, host, voice } = await setup(rt);
    await presence.enter(s, rt);
    expect(members.enroll).toHaveBeenCalledWith(rt.room.id, ana);
    expect(host.set).toHaveBeenCalledWith(rt, ana.id);
    expect(voice.say).toHaveBeenCalledWith(rt, 'Ana rejoint le salon.', true);
    expect(members.emit).toHaveBeenCalledWith(rt, ana.id);
    expect(s.join).toHaveBeenCalledWith(`room:${rt.room.id}`);
    expect(s.data.roomId).toBe(rt.room.id);
    expect(rt.members.get(ana.id)?.sockets).toEqual(new Set([s.id]));
  });

  it('a member back: no line, no new host; a second connection changes nothing for the others', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' }));
    const { presence, members, host, voice } = await setup(rt, new Set([ana.id]));
    await presence.enter(socket(ana), rt);
    expect(host.set).not.toHaveBeenCalled();
    expect(voice.say).not.toHaveBeenCalled();
    expect(members.emit).toHaveBeenCalledTimes(1); // he was away: now here
    await presence.enter(socket(ana), rt);
    expect(members.emit).toHaveBeenCalledTimes(1);
  });

  it('away only after the grace once his last connection left; the activities hear it', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' })),
      one = socket(ana),
      two = socket(ana);
    const { presence, members, left } = await setup(rt, new Set([ana.id]));
    await presence.enter(one, rt);
    await presence.enter(two, rt);
    members.emit.mockClear();
    presence.leave(one);
    expect(rt.members.get(ana.id)?.grace).toBeNull(); // another connection is still here
    presence.leave(two);
    expect(two.leave).toHaveBeenCalledWith(`room:${rt.room.id}`);
    expect(two.data.roomId).toBeNull();
    const m = rt.members.get(ana.id)!;
    expect(m.grace).not.toBeNull();
    vi.advanceTimersByTime(PRESENCE.graceMs - 1);
    expect(members.emit).not.toHaveBeenCalled();
    const since = Date.now() - (PRESENCE.graceMs - 1);
    vi.advanceTimersByTime(1);
    expect(m.grace).toBeNull();
    expect(m.awaySince).toBe(since);
    expect(members.emit).toHaveBeenCalledWith(rt, ana.id);
    expect(left).toHaveBeenCalledWith(rt, ana.id);
  });

  it('his last seen is written when the grace ends, at the moment he left, not before', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' })),
      s = socket(ana);
    const { presence, members } = await setup(rt, new Set([ana.id]));
    await presence.enter(s, rt);
    const left = Date.now();
    presence.leave(s);
    vi.advanceTimersByTime(PRESENCE.graceMs - 1);
    expect(members.seen).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(members.seen).toHaveBeenCalledTimes(1);
    expect(members.seen).toHaveBeenCalledWith(rt.room.id, ana.id, new Date(left));
  });

  it('the grace is PRESENCE_GRACE_MS when the server is given one', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' })),
      s = socket(ana);
    const { presence, members } = await setup(rt, new Set([ana.id]), 1500);
    await presence.enter(s, rt);
    presence.leave(s);
    vi.advanceTimersByTime(1499);
    expect(members.seen).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(members.seen).toHaveBeenCalledTimes(1);
    expect(rt.members.get(ana.id)?.awaySince).not.toBeNull();
  });

  it('back within the grace: he never was away', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' })),
      s = socket(ana);
    const { presence, members, left } = await setup(rt, new Set([ana.id]));
    await presence.enter(s, rt);
    members.emit.mockClear();
    presence.leave(s);
    vi.advanceTimersByTime(PRESENCE.graceMs / 2);
    await presence.enter(socket(ana), rt);
    vi.advanceTimersByTime(PRESENCE.graceMs);
    expect(rt.members.get(ana.id)).toMatchObject({ awaySince: null, grace: null });
    expect(members.emit).not.toHaveBeenCalled();
    expect(left).not.toHaveBeenCalled();
    expect(members.seen).not.toHaveBeenCalled();
  });

  it('a room deleted: no grace ends in it any more', async () => {
    const ana = account('Ana'),
      rt = playing(room({ hostId: 'someone' })),
      s = socket(ana);
    const { presence, members } = await setup(rt, new Set([ana.id]));
    await presence.enter(s, rt);
    members.emit.mockClear();
    presence.leave(s);
    presence.drop(rt);
    vi.advanceTimersByTime(PRESENCE.graceMs);
    expect(members.emit).not.toHaveBeenCalled();
  });
});
