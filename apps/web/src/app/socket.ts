// The one connection to the server, held apart so that what speaks over it (request.ts) and what opens it (net.ts) do
// not import each other. What the server emits is typed by the protocol (`ServerEvents`); what the client emits stays
// the library's open map, request.ts typing each intent (its name, body and answer).
import type { Socket } from 'socket.io-client';
import type { ServerEvents } from '@slopesque/shared';

/** Socket.IO's default map of events: any name, any arguments. */
type OpenEvents = Socket extends Socket<infer Events> ? Events : never;
export type ServerSocket = Socket<ServerEvents, OpenEvents>;

let current: ServerSocket | null = null;

/** The connection now (null: none opened, or closed). */
export const currentSocket = () => current;
export const setSocket = (s: ServerSocket | null) => {
  current = s;
};
