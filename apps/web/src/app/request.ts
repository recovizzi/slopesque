// An intent sent to the server over the connection (net.ts opens it), and its answer.
import type { Ack, IntentArgs, IntentName, IntentResults } from '@slopesque/shared';
import { currentSocket } from './socket';

/** An intent, its body typed by the protocol (every field it requires), and its answer. */
export async function request<N extends IntentName>(name: N, ...[body]: IntentArgs<N>): Promise<Ack<IntentResults[N]>> {
  const socket = currentSocket();
  if (!socket?.connected) return { ok: false, error: 'Pas de connexion au serveur.' };
  try {
    return await socket.timeout(10_000).emitWithAck(name, body ?? {});
  } catch {
    return { ok: false, error: 'Le serveur ne répond pas.' };
  }
}
