// The one connection to the server, held apart so that what speaks over it (request.ts) and what opens it (net.ts) do
// not import each other.
import type { Socket } from 'socket.io-client';

let current: Socket | null = null;

/** The connection now (null: none opened, or closed). */
export const currentSocket = () => current;
export const setSocket = (s: Socket | null) => {
  current = s;
};
