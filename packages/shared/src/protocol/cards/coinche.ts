// The Coinche: the deal as a seat sees it, its target scores, and the intents that play it.
import { Coinche } from '@slopesque/engines';
import { z } from 'zod';
import { same } from '../common.js';
import type { CardGameEntry, DealMode } from './table.js';

/** A Coinche contract's trump: a suit, « SA » (sans atout) or « TA » (tout atout). */
export type CoincheTrump = Coinche.Trump;
/** The Coinche's deal as a seat sees it (engines' coincheView: the others' hands as backs). */
export type CoincheView = ReturnType<typeof Coinche.coincheView>;
/** The scores a game can be played to: the engines' (Coinche.TARGETS). */
export const COINCHE_TARGETS = Coinche.TARGETS;
/** After a deal's count, the next deal: at `at`, or when every seated player is ready (coinche:next). */
export interface CoincheNext {
  at: number;
  ready: string[];
}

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
  /** The Coinche's settings: its target score (coinche:target; default 1 000), its way of dealing (cards:deal-mode). */
  interface CardTableSettings {
    coincheTarget?: number;
    dealMode?: DealMode;
  }
  /** Sent with the table whatever the game: the deal's count shown, the next deal (null: none, or another game). */
  interface CardsTableView {
    next: CoincheNext | null;
  }
}

export const coincheIntents = {
  'coinche:say': z.object({
    kind: z.enum(['pass', 'bid', 'coinche', 'surcoinche']),
    value: z
      .number()
      .int()
      .min(Math.min(...Coinche.VALUES))
      .max(Coinche.CAPOT)
      .optional(),
    suit: z.enum(Coinche.TRUMPS).optional(),
  }),
  'coinche:next': z.object({}),
  'coinche:target': z.object({
    target: z
      .number()
      .int()
      .refine(n => (COINCHE_TARGETS as readonly number[]).includes(n)),
  }),
} as const;
// coinche:say's words are the engines' (Coinche.Say), its suits their trumps
type SayIntent = z.infer<(typeof coincheIntents)['coinche:say']>;
same<SayIntent['kind'], Coinche.Say['kind']>(true);
same<NonNullable<SayIntent['suit']>, Coinche.Trump>(true);

export interface CoincheResults {
  'coinche:say': null;
  'coinche:next': null;
  'coinche:target': null;
}
