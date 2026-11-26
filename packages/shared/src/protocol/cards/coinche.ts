// The Coinche: the deal as a seat sees it, its target scores, and the intents that play it.
import { Coinche } from '@slopesque/engines';
import { z } from 'zod';
import type { CardGameEntry } from './table.js';

/** A Coinche contract's trump: a suit, « SA » (sans atout) or « TA » (tout atout). */
export type CoincheTrump = Coinche.Trump;
/** The Coinche's deal as a seat sees it (engines' coincheView: the others' hands as backs). */
export type CoincheView = ReturnType<typeof Coinche.coincheView>;
/** The scores a game can be played to: the engines' (Coinche.TARGETS). */
export const COINCHE_TARGETS = Coinche.TARGETS;

/** The Coinche at the common table: its name, its numbers of seats (two teams of two), its ranking's name. */
export const COINCHE_GAME = {
  key: 'coinche',
  name: 'Coinche',
  players: [4],
  score: 'de la Coinche',
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    coinche: CoincheView;
  }
}

export const coincheIntents = {
  'coinche:say': z.object({
    kind: z.enum(['pass', 'bid', 'coinche', 'surcoinche']),
    value: z.number().int().min(80).max(250).optional(),
    suit: z.enum(['S', 'H', 'D', 'C', 'SA', 'TA']).optional(),
  }),
  'coinche:next': z.object({}),
  'coinche:target': z.object({
    target: z
      .number()
      .int()
      .refine(n => (COINCHE_TARGETS as readonly number[]).includes(n)),
  }),
} as const;

export interface CoincheResults {
  'coinche:say': null;
  'coinche:next': null;
  'coinche:target': null;
}
