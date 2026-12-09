// What RoomEvents sends and where (the channel's name, the numbering) and its one policy before the Socket.IO server
// started: nobody is connected, so everything is dropped (the numbered events still count). @nestjs/testing, no socket.
import { describe, expect, it } from 'vitest';
import { SocketServer } from '../../src/realtime/socket-server.js';
import { RoomEvents, roomChannel } from '../../src/rooms/room-events.js';
import { account, fakeIo, playing } from './fixtures.js';

const events = (server: unknown) => new RoomEvents(server as SocketServer);

describe('RoomEvents', () => {
  it("sends to the room's channel, named in one place", async () => {
    const io = fakeIo(),
      rt = playing(),
      ev = events(io.server);
    ev.send(rt, 'effect', { id: 'x' } as never);
    ev.emit(rt, { type: 'message-removed', id: 1 });
    expect(io.sent.map(s => [s.to, s.event])).toEqual([
      [roomChannel(rt.room.id), 'effect'],
      [roomChannel(rt.room.id), 'event'],
    ]);
    expect(roomChannel('r1')).toBe('room:r1');
    expect(rt.seq).toBe(1);
  });

  it('sends each player what he may see, a promise included', async () => {
    const io = fakeIo(),
      rt = playing(),
      a = account('Ana'),
      got: unknown[] = [];
    io.sockets.set(roomChannel(rt.room.id), [
      { data: { account: a, ip: '', roomId: null }, emit: (_e, p) => got.push(p) },
    ]);
    await events(io.server).sendEach(rt, 'proposal', async me => ({ type: 'removed', id: me.length }));
    expect(got).toEqual([{ type: 'removed', id: a.id.length }]);
  });

  it('drops everything before the server started, and still numbers the events', async () => {
    const rt = playing(),
      ev = events({
        started: null,
        get io(): never {
          throw new Error('used before start');
        },
      });
    ev.send(rt, 'room-gone', { key: 'k' });
    ev.empty(rt);
    ev.emit(rt, { type: 'message-removed', id: 1 });
    await ev.sendEach(rt, 'state', () => ({}) as never);
    await ev.emitEach(rt, () => ({ type: 'message-removed', id: 1 }));
    expect(rt.seq).toBe(2);
  });
});
