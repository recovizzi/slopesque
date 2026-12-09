// The HTTP check of a code, before any connection exists.
import type { Ack, IntentResults } from '@slopesque/shared';
import { serverBase } from '../../lib/server';

/** HTTP, before any connection: does an account have this code? */
export async function checkCode(
  server: string,
  code: string,
  resume = false,
): Promise<Ack<IntentResults['account:check']>> {
  try {
    const r = await fetch(`${serverBase(server)}/api/account/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, resume }),
      signal: AbortSignal.timeout(8000),
    });
    return await r.json();
  } catch {
    return { ok: false, error: `Serveur injoignable : ${server}` };
  }
}
