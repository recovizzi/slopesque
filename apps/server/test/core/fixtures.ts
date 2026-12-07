// What the core's unit tests share: a room, a room being played, an account, a socket — no Postgres, no Socket.IO.
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { vi } from 'vitest';
import type { Account } from '../../src/accounts/accounts.service.js';
import type { RoomRt, RoomSlots } from '../../src/rooms/room-rt.js';
import type { SocketData } from '../../src/realtime/socket-types.js';
import type { Room } from '../../src/rooms/room-store.service.js';

export function room(over: Partial<Room> = {}): Room {
  const at = new Date();
  return {
    id: randomUUID(),
    key: 'ABCD-EFGH',
    name: 'test',
    hostId: null,
    rules: {},
    createdAt: at,
    lastActivityAt: at,
    ...over,
  };
}

export function playing(r: Room = room()): RoomRt {
  return { room: r, seq: 0, members: new Map(), vote: null, notice: null, slots: {} as RoomSlots };
}

export function account(name: string): Account {
  const at = new Date();
  return {
    id: randomUUID(),
    codeHmac: randomUUID(),
    name,
    hue: null,
    quick: null,
    rooms: [],
    gifFavorites: [],
    createdAt: at,
    lastSeenAt: at,
  };
}

/** A connection of this account: what the core reads of a Socket.IO socket. */
export function socket(of: Account) {
  const data: SocketData = { account: of, ip: '127.0.0.1', roomId: null };
  return {
    id: randomUUID(),
    data,
    join: vi.fn(async (_room: string | string[]) => {}),
    leave: vi.fn(async (_room: string | string[]) => {}),
  };
}

/** The Socket.IO server as RoomEvents and the SocketServer reach it: what each room's channel and each socket got. */
export function fakeIo() {
  const sent: { to: string; event: string; payload: unknown }[] = [];
  const sockets = new Map<string, { data: SocketData; emit: (event: string, payload: unknown) => void }[]>();
  const channel = (to: string) => ({
    emit: (event: string, payload: unknown) => {
      sent.push({ to, event, payload });
    },
    fetchSockets: async () => sockets.get(to) ?? [],
  });
  const io = { to: channel, in: channel };
  return {
    sent,
    sockets,
    server: {
      get io() {
        return io;
      },
      get started() {
        return io;
      },
    },
  };
}
