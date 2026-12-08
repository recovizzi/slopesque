// The way into a room (RoomHub, RoomLoader, Presence, the RoomRegistry), with @nestjs/testing: players arriving
// together in a room not in memory (all reconnecting after a restart) share one load, and one room.
import { Test } from '@nestjs/testing';
import { describe, expect, it, vi } from 'vitest';
import { MessageStore } from '../../src/messages/message-store.service.js';
import { DB } from '../../src/db/db.module.js';
import { PRESENCE } from '@slopesque/shared';
import { ENV } from '../../src/config/config.module.js';
import { SocketServer } from '../../src/realtime/socket-server.js';
import { Activities } from '../../src/rooms/activities.service.js';
import { Presence } from '../../src/rooms/hub/presence.service.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomHost } from '../../src/rooms/hub/room-host.service.js';
import { RoomHub } from '../../src/rooms/hub/room-hub.service.js';
import { RoomLoader } from '../../src/rooms/hub/room-loader.service.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import type { RoomRt } from '../../src/rooms/room-rt.js';
import { RoomStates } from '../../src/rooms/hub/room-state.service.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { RoomStore } from '../../src/rooms/room-store.service.js';
import { Scores } from '../../src/rooms/scores.service.js';
import { account, fakeIo, room, socket } from './fixtures.js';

describe('RoomHub and RoomLoader', () => {
  it('two players arriving together in a room not in memory: one load, one room with both', async () => {
    const r = room({ hostId: 'someone' });
    let restored = () => {};
    const wheel = {
      key: 'wheel',
      init: vi.fn(),
      view: () => ({}),
      // the load takes its time: the second player arrives during it
      restore: vi.fn(
        () =>
          new Promise<string | null>(res => {
            restored = () => res('le tirage');
          }),
      ),
    };
    const chat = { send: vi.fn(async () => ({})) };
    const states = { of: vi.fn(async (_rt: RoomRt, _me: string) => ({})) };
    const module = await Test.createTestingModule({
      providers: [
        RoomHub,
        RoomLoader,
        Presence,
        { provide: ENV, useValue: { PRESENCE_GRACE_MS: PRESENCE.graceMs } },
        RoomRegistry,
        RoomEvents,
        { provide: SocketServer, useValue: fakeIo().server },
        { provide: DB, useValue: {} },
        { provide: RoomStore, useValue: { byKey: async () => r } },
        { provide: Activities, useValue: { all: () => [wheel] } },
        { provide: MessageStore, useValue: chat },
        { provide: RoomMembers, useValue: { enroll: async () => true, emit: async () => {} } },
        { provide: RoomVoice, useValue: { say: async () => {} } },
        { provide: Scores, useValue: {} },
        { provide: RoomHost, useValue: { set: async () => {} } },
        { provide: RoomStates, useValue: states },
      ],
    }).compile();
    const hub = module.get(RoomHub),
      rooms = module.get(RoomRegistry);
    const ana = account('Ana'),
      bob = account('Bob');
    const joins = [hub.join(socket(ana), r.key, null), hub.join(socket(bob), r.key, null)];
    await vi.waitFor(() => expect(wheel.restore).toHaveBeenCalled());
    restored();
    await Promise.all(joins);
    expect(wheel.init).toHaveBeenCalledTimes(1);
    expect(wheel.restore).toHaveBeenCalledTimes(1);
    expect(chat.send).toHaveBeenCalledTimes(1); // the restart said once
    const rt = rooms.get(r.id)!;
    expect(states.of.mock.calls.map(([of, me]) => [of, me])).toEqual([
      [rt, ana.id],
      [rt, bob.id],
    ]);
    expect([...rt.members.keys()]).toEqual([ana.id, bob.id]);
    expect(rt.notice?.title).toBe('Partie perdue');
    // in memory now: no other load
    await hub.join(socket(account('Cleo')), r.key, null);
    expect(wheel.init).toHaveBeenCalledTimes(1);
  });
});
