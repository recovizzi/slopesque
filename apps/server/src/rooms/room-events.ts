// A room's events (openspec: realtime-sync, design decision 4): numbered (rt.seq), sent to the room's Socket.IO
// channel, or to each player as he may see it. Below every service that emits (the members, the room's lines, the
// host…), so that none needs another to emit; the activities inject it.
import { Injectable } from '@nestjs/common';
import type { RoomEvent } from '@slopesque/shared';
import { SocketServer } from '../realtime/socket-server.js';
import type { RoomRt, SocketData } from './room-rt.js';

@Injectable()
export class RoomEvents {
  constructor(private readonly sockets: SocketServer) {}

  /** The room's Socket.IO channel. */
  to(rt: RoomRt) {
    return this.sockets.io.to(`room:${rt.room.id}`);
  }

  emit(rt: RoomRt, e: RoomEvent) {
    rt.seq++;
    this.sockets.started?.to(`room:${rt.room.id}`).emit('event', { ...e, seq: rt.seq });
  }

  /** Outside the numbered events (a missed one is not replayed, as `fx`): each player gets `channel`'s message as he
   *  may see it (a proposition's ratings: add-proposals-app). */
  async sendEach<T>(rt: RoomRt, channel: string, make: (me: string) => T) {
    const io = this.sockets.started;
    if (!io) return;
    for (const s of await io.in(`room:${rt.room.id}`).fetchSockets())
      s.emit(channel, make((s.data as SocketData).account.id));
  }

  /** Each player gets the event as he may see it (the host's answer hidden until the reveal, his own hand…). */
  async emitEach(rt: RoomRt, event: (me: string) => RoomEvent) {
    rt.seq++;
    for (const s of await this.sockets.io.in(`room:${rt.room.id}`).fetchSockets()) {
      s.emit('event', { ...event((s.data as SocketData).account.id), seq: rt.seq });
    }
  }
}
