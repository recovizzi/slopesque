// The Texas Hold'em: the game as a seat sees it, its rules (the host's settings), and the intents that play it.
import { Holdem } from '@slopesque/engines';
import { z } from 'zod';
import { same } from '../common.js';
import type { CardGameEntry } from './card.js';

/** The Hold'em's game as a seat sees it (engines' holdemView: the others' cards as backs until turned over, the deck
 *  always empty). */
export type HoldemView = ReturnType<typeof Holdem.holdemView>;
/** The Hold'em's game: the starting chips, the blinds up every N hands (0: never). */
export type HoldemRules = Holdem.Settings;
/** The starting stacks and the blinds' rises the host can choose: the engines' (Holdem.STACKS, Holdem.EVERY). */
export const HOLDEM_STACKS = Holdem.STACKS;
export const HOLDEM_EVERY = Holdem.EVERY;

/** The Texas Hold'em at the common table: its name, its numbers of seats, its ranking's name. */
export const HOLDEM_GAME = {
  key: 'holdem',
  name: "Texas Hold'em",
  players: [2, 3, 4, 5, 6, 7, 8],
  score: "du Texas Hold'em",
  direction: 'left', // TDA
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    holdem: HoldemView;
  }
  /** The Hold'em's rules chosen by the host (holdem:set-rules; default: the engines' DEFAULT_SETTINGS). */
  interface CardTableSettings {
    holdemRules: HoldemRules;
  }
}

export const holdemIntents = {
  /** The engines' moves (Holdem.Move): a raise says to how much, the others nothing. */
  'holdem:act': z.discriminatedUnion('act', [
    z.object({ act: z.enum(['fold', 'check', 'call', 'allin']) }),
    z.object({ act: z.literal('raise'), to: z.number().int().min(1).max(100_000_000) }),
  ]),
  'holdem:set-rules': z.object({
    stack: z
      .number()
      .int()
      .refine(n => (HOLDEM_STACKS as readonly number[]).includes(n))
      .optional(),
    every: z
      .number()
      .int()
      .refine(n => (HOLDEM_EVERY as readonly number[]).includes(n))
      .optional(),
  }),
  'holdem:end': z.object({}),
} as const;
// holdem:act's moves are the engines' player moves (a blind or a bet is the server's, never an intent's)
same<z.infer<(typeof holdemIntents)['holdem:act']>, Holdem.Move>(true);

export interface HoldemResults {
  'holdem:act': null;
  'holdem:set-rules': null;
  'holdem:end': null;
}
