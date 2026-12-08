// The table's settings and the game it played last, read from the room's saved rules.
import { Bots, Coinche, Holdem } from '@slopesque/engines';
import { CARD_GAMES, CARD_PLAYERS, type DealMode } from '@slopesque/shared';
import { z } from 'zod';
import { readSaved } from '../../rooms/read-saved.js';

const lookField = z.string().nullable();
const SETTINGS = {
  // each game's number of seats, one of the numbers it plays at
  ...Object.fromEntries(CARD_GAMES.map(g => [g.key, z.literal(CARD_PLAYERS[g.key] as readonly number[])] as const)),
  bots: z.enum(Object.keys(Bots.LEVELS) as [Bots.Level, ...Bots.Level[]]),
  dealMode: z.custom<DealMode>(mode => mode === 'random' || mode === 'classic'),
  coincheTarget: z.literal(Coinche.TARGETS),
  holdemRules: z.object({ stack: z.literal(Holdem.STACKS), every: z.literal(Holdem.EVERY) }),
  // a room saved before the robots' names has none for them
  look: z.object({ trumps: lookField.optional(), back: lookField.optional(), bots: lookField.optional() }),
};

/** The host's saved settings of the table: every one that fits what this version knows, and the keys it does not know
 *  as they were saved (a settings object another version added to); the others are left out: their default applies. */
export const readSavedCards = (raw: unknown) => readSaved(SETTINGS, raw, true);

/** The game the table played last (a key, read back only if a game of this version has it). */
export const readSavedGame = (raw: unknown) => (typeof raw === 'string' ? raw : undefined);
