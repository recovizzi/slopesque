// The Socket.IO server and sockets as this application types them: what it emits (`ServerEvents`, the protocol's) and
// what each connection carries once accepted (`SocketData`). What it receives is each gateway's intents.
import type { DefaultEventsMap, Server, Socket } from 'socket.io';
import type { ServerEvents } from '@slopesque/shared';
import type { Account } from '../accounts/accounts.service.js';

/** What a connection carries: its player, where it comes from, the room it is in. */
export interface SocketData {
  account: Account;
  ip: string;
  roomId: string | null;
}

export type AppServer = Server<DefaultEventsMap, ServerEvents, DefaultEventsMap, SocketData>;
export type AppSocket = Socket<DefaultEventsMap, ServerEvents, DefaultEventsMap, SocketData>;
