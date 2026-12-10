// An intent sent to the server over the connection (net.ts opens it), and its answer.
import type { Ack, IntentArgs, IntentName, IntentResults } from '@slopesque/shared';
import { OFFLINE } from '../lib/text';
import { currentSocket } from './socket';

/** The timed socket with its per-intent typing (ClientEvents) widened: TypeScript cannot resolve a tuple over a generic
 *  intent name, while request's signature already ties the body and the answer to the name. */
type GenericEmitter = { emitWithAck<N extends IntentName>(name: N, body: object): Promise<Ack<IntentResults[N]>> };

/** An intent, its body typed by the protocol (every field it requires), and its answer. */
export async function request<N extends IntentName>(name: N, ...[body]: IntentArgs<N>): Promise<Ack<IntentResults[N]>> {
  const socket = currentSocket();
  if (!socket?.connected) return { ok: false, error: OFFLINE };
  try {
    return await (socket.timeout(10_000) as GenericEmitter).emitWithAck(name, body ?? {});
  } catch {
    return { ok: false, error: 'Le serveur ne répond pas.' };
  }
}
