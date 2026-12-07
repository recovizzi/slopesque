// How an HTTP route that takes an intent's body answers, as the WebSocket's IntentRunner does: validated (zod), run,
// `{ ok: true, value }`, or `{ ok: false, error }` for a refusal said to the player (UserError). An unexpected error is
// not answered: it reaches Nest (a 500).
import type { z } from 'zod';
import { UserError } from '../errors.js';

export const INVALID_REQUEST = 'Demande invalide.';

export async function answer<S extends z.ZodType, T>(
  schema: S,
  body: unknown,
  run: (query: z.output<S>) => Promise<T>,
): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) return { ok: false, error: INVALID_REQUEST };
  try {
    return { ok: true, value: await run(parsed.data) };
  } catch (e) {
    if (e instanceof UserError) return { ok: false, error: e.message };
    throw e;
  }
}
