// The Coinche: the deal as a seat sees it, its target scores, and the intents that play it.
import { Coinche } from '@slopesque/engines';
import { z } from 'zod';
import { same } from '../common.js';
import type { CardGameEntry, DealMode } from './card.js';

/** The Coinche's deal as a seat sees it (engines' coincheView: the others' hands as backs). */
export type CoincheView = ReturnType<typeof Coinche.coincheView>;
/** The scores a game can be played to: the engines' (Coinche.TARGETS). */
export const COINCHE_TARGETS = Coinche.TARGETS;
/** After a deal's count, the next deal: at `at`, or when every seated player is ready (coinche:continue). */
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
  direction: 'right', // belote contrée: FFB, pagat
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    coinche: CoincheView;
  }
  /** The Coinche's settings: its target score (coinche:set-target; default 1 000), its way of dealing (cards:set-deal-mode). */
  interface CardTableSettings {
    coincheTarget: number;
    dealMode: DealMode;
  }
  /** Sent with the table whatever the game: the deal's count shown, the next deal (null: none, or another game). */
  interface CardsTableView {
    next: CoincheNext | null;
  }
}

export const coincheIntents = {
  /** The engines' words (Coinche.Say): a bid names its value and its trump, the others nothing. */
  'coinche:bid': z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('pass') }),
    z.object({
      kind: z.literal('bid'),
      value: z
        .number()
        .int()
        .min(Math.min(...Coinche.VALUES))
        .max(Coinche.CAPOT),
      suit: z.enum(Coinche.TRUMPS),
    }),
    z.object({ kind: z.literal('coinche') }),
    z.object({ kind: z.literal('surcoinche') }),
  ]),
  'coinche:continue': z.object({}),
  'coinche:set-target': z.object({
    target: z
      .number()
      .int()
      .refine(n => (COINCHE_TARGETS as readonly number[]).includes(n)),
  }),
} as const;
// coinche:bid is the engines' Coinche.Say, as is
same<z.infer<(typeof coincheIntents)['coinche:bid']>, Coinche.Say>(true);

export interface CoincheResults {
  'coinche:bid': null;
  'coinche:continue': null;
  'coinche:set-target': null;
}
