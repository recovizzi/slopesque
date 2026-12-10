// The one connection to the server, held apart so that what speaks over it (request.ts) and what opens it (net.ts) do
// not import each other. What the server emits is typed by the protocol (`ServerEvents`), and so is what the client
// emits: one event per intent, its body, acknowledged by its answer.
import type { Socket } from 'socket.io-client';
import type { Ack, Intent, IntentName, IntentResults, ServerEvents } from '@slopesque/shared';

/** What the client emits: each intent by its name, with its body and the acknowledgement of its answer. */
export type ClientEvents = {
  [N in IntentName]: (body: Intent<N>, ack: (answer: Ack<IntentResults[N]>) => void) => void;
};
export type ServerSocket = Socket<ServerEvents, ClientEvents>;

let current: ServerSocket | null = null;

/** The connection now (null: none opened, or closed). */
export const currentSocket = () => current;
export const setSocket = (s: ServerSocket | null) => {
  current = s;
};
