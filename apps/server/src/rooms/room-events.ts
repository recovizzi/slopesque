// A room's events (openspec: realtime-sync, design decision 4): numbered (rt.seq), sent to the room's Socket.IO
// channel, or to each player as he may see it. Below every service that emits (the members, the room's lines, the
// host…), so that none needs another to emit; the activities inject it. Before the Socket.IO server started nobody is
// connected: whatever is emitted then reaches nobody and is dropped.
import { Injectable } from '@nestjs/common';
import type { RoomEvent, ServerEvents } from '@slopesque/shared';
import { SocketServer } from '../realtime/socket-server.js';
import type { RoomRt } from './room-rt.js';

/** A room's Socket.IO channel: the one place its name is written. */
export const roomChannel = (roomId: string) => `room:${roomId}`;

/** The events outside the numbered ones (a missed one is not replayed). */
type Unnumbered = Exclude<keyof ServerEvents, 'event' | 'hello' | 'fatal'>;
type Payload<K extends Unnumbered> = Parameters<ServerEvents[K]>[0];

@Injectable()
export class RoomEvents {
  constructor(private readonly sockets: SocketServer) {}

  emit(rt: RoomRt, e: RoomEvent) {
    rt.seq++;
    this.sockets.started?.to(roomChannel(rt.room.id)).emit('event', { ...e, sequence: rt.seq });
  }

  /** Outside the numbered events: the whole room gets the same message (`effect`, a proposition's removal). */
  send<K extends Unnumbered>(rt: RoomRt, channel: K, payload: Payload<K>) {
    this.sockets.started?.to(roomChannel(rt.room.id)).emit(channel, ...([payload] as Parameters<ServerEvents[K]>));
  }

  /** Outside the numbered events: each player gets `channel`'s message as he may see it (a proposition's ratings:
   *  add-proposals-app; the room's full state after a console change). */
  async sendEach<K extends Unnumbered>(rt: RoomRt, channel: K, make: (me: string) => Payload<K> | Promise<Payload<K>>) {
    const io = this.sockets.started;
    if (!io) return;
    for (const s of await io.in(roomChannel(rt.room.id)).fetchSockets()) {
      s.emit(channel, ...([await make(s.data.account.id)] as Parameters<ServerEvents[K]>));
    }
  }

  /** Each player gets the event as he may see it (the host's answer hidden until the reveal, his own hand…). */
  async emitEach(rt: RoomRt, event: (me: string) => RoomEvent) {
    rt.seq++;
    const io = this.sockets.started;
    if (!io) return;
    for (const s of await io.in(roomChannel(rt.room.id)).fetchSockets()) {
      s.emit('event', { ...event(s.data.account.id), sequence: rt.seq });
    }
  }

  /** The room is gone: every connection leaves its channel. */
  empty(rt: RoomRt) {
    const channel = roomChannel(rt.room.id);
    this.sockets.started?.in(channel).socketsLeave(channel);
  }
}
