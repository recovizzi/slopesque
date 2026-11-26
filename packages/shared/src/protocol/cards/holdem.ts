// The Texas Hold'em: the game as a seat sees it, its rules, and the intents that play it.
import { Holdem } from '@slopesque/engines';
import { z } from 'zod';
import type { CardGameEntry } from './table.js';

/** The Hold'em's game as a seat sees it (engines' holdemView: the others' cards as backs until turned over, the deck
 *  always empty). */
export type HoldemView = ReturnType<typeof Holdem.holdemView>;
export type HoldemAct = Holdem.Act;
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
} as const satisfies CardGameEntry;
declare module './table.js' {
  interface CardGameViews {
    holdem: HoldemView;
  }
}

export const holdemIntents = {
  'holdem:act': z.object({
    act: z.enum(['fold', 'check', 'call', 'raise', 'allin']),
    to: z.number().int().min(1).max(100_000_000).optional(),
  }),
  'holdem:rules': z.object({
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

export interface HoldemResults {
  'holdem:act': null;
  'holdem:rules': null;
  'holdem:end': null;
}
