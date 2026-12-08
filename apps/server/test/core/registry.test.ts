// The rooms in memory and their emission (RoomRegistry, RoomEvents, room-rules), with @nestjs/testing: no Postgres, no
// Socket.IO.
import { Test } from '@nestjs/testing';
import { describe, expect, it } from 'vitest';
import { DB } from '../../src/db/db.module.js';
import { SocketServer } from '../../src/realtime/socket-server.js';
import { RoomEvents } from '../../src/rooms/room-events.js';
import { RoomMembers } from '../../src/rooms/room-members.service.js';
import { RoomRegistry } from '../../src/rooms/room-registry.js';
import { activityOf, requireHost, scopeOf } from '../../src/rooms/room-rules.js';
import { RoomVoice } from '../../src/rooms/room-voice.service.js';
import { Scores } from '../../src/rooms/scores.service.js';
import { account, fakeIo, playing, room } from './fixtures.js';

async function registry() {
  const io = fakeIo();
  const module = await Test.createTestingModule({
    providers: [
      RoomRegistry,
      RoomEvents,
      { provide: SocketServer, useValue: io.server },
      { provide: DB, useValue: {} },
      { provide: RoomMembers, useValue: {} },
      { provide: RoomVoice, useValue: {} },
      { provide: Scores, useValue: {} },
    ],
  }).compile();
  return { rooms: module.get(RoomRegistry), events: module.get(RoomEvents), io };
}

describe('RoomRegistry', () => {
  it("keeps the rooms being played, and finds a socket's room", async () => {
    const { rooms } = await registry();
    const rt = playing(),
      other = playing(room({ key: 'WXYZ-WXYZ' }));
    rooms.add(rt);
    rooms.add(other);
    expect(rooms.get(rt.room.id)).toBe(rt);
    expect(rooms.all()).toEqual([rt, other]);
    expect(rooms.isLive(rt)).toBe(true);
    const data = { account: account('Ana'), ip: '', roomId: rt.room.id };
    expect(rooms.roomOf({ data })).toBe(rt);
    rooms.remove(rt.room.id);
    expect(rooms.isLive(rt)).toBe(false);
    expect(() => rooms.roomOf({ data })).toThrow("Tu n'es dans aucun salon.");
  });

  it("sends an event to the room's channel, numbered", async () => {
    const { events, io } = await registry();
    const rt = playing();
    events.emit(rt, { type: 'host', host: 'a' });
    events.emit(rt, { type: 'message-removed', id: 7 });
    expect(rt.seq).toBe(2);
    expect(io.sent).toEqual([
      { to: `room:${rt.room.id}`, event: 'event', payload: { type: 'host', host: 'a', sequence: 1 } },
      { to: `room:${rt.room.id}`, event: 'event', payload: { type: 'message-removed', id: 7, sequence: 2 } },
    ]);
  });

  it('sends each player the event as he may see it, under one number', async () => {
    const { events, io } = await registry();
    const rt = playing(),
      ana = account('Ana'),
      bob = account('Bob');
    const got: Record<string, unknown[]> = { [ana.id]: [], [bob.id]: [] };
    io.sockets.set(
      `room:${rt.room.id}`,
      [ana, bob].map(a => ({
        data: { account: a, ip: '', roomId: rt.room.id },
        emit: (event: string, payload: unknown) => {
          got[a.id]!.push({ event, payload });
        },
      })),
    );
    await events.emitEach(rt, me => ({ type: 'host', host: me }));
    expect(got[ana.id]).toEqual([{ event: 'event', payload: { type: 'host', host: ana.id, sequence: 1 } }]);
    expect(got[bob.id]).toEqual([{ event: 'event', payload: { type: 'host', host: bob.id, sequence: 1 } }]);
    expect(io.sent).toEqual([]);
  });

  it('lists the players connected, or within their grace', async () => {
    const { rooms } = await registry();
    const rt = playing();
    rt.members.set('here', { sockets: new Set(['s1']), awaySince: null, grace: null });
    rt.members.set('grace', { sockets: new Set(), awaySince: null, grace: setTimeout(() => {}, 0) });
    rt.members.set('away', { sockets: new Set(), awaySince: Date.now(), grace: null });
    expect(rooms.connected(rt)).toEqual(['here', 'grace']);
  });

  it('reads the activity, its session and the host from the rules', async () => {
    const rt = playing(room({ hostId: 'h' }));
    expect(activityOf(rt)).toEqual({ activity: 'chat' });
    expect(scopeOf(rt)).toBe('chat#0');
    rt.room = { ...rt.room, rules: { activity: { activity: 'wheel' }, scope: 3 } };
    expect(scopeOf(rt)).toBe('wheel#3');
    expect(() => requireHost(rt, 'x')).toThrow("Seul l'hôte peut faire ça.");
    expect(() => requireHost(rt, 'h')).not.toThrow();
  });
});
