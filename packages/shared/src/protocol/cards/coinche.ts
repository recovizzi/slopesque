// The Coinche: the deal as a seat sees it, its target scores, and the intents that play it.
import type { Coinche } from '@slopesque/engines';
import { z } from 'zod';

/** A Coinche contract's trump: a suit, « SA » (sans atout) or « TA » (tout atout). */
export type CoincheTrump = Coinche.Trump;
/** The Coinche's deal as a seat sees it (engines' coincheView: the others' hands as backs). */
export type CoincheView = ReturnType<typeof Coinche.coincheView>;
export const COINCHE_TARGETS = [1000, 1500, 2000] as const;

export const coincheIntents = {
  'coinche:say': z.object({ kind: z.enum(['pass', 'bid', 'coinche', 'surcoinche']), value: z.number().int().min(80).max(250).optional(), suit: z.enum(['S', 'H', 'D', 'C', 'SA', 'TA']).optional() }),
  'coinche:next': z.object({}),
  'coinche:target': z.object({ target: z.number().int().refine(n => (COINCHE_TARGETS as readonly number[]).includes(n)) }),
} as const;

export interface CoincheResults {
  'coinche:say': null;
  'coinche:next': null;
  'coinche:target': null;
}
