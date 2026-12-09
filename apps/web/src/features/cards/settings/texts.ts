// What Partie says of the robots, whatever the card game: their levels and their names. (A game's own words: its
// entry, games.ts; the games' names: the protocol's catalogue, CARD_GAME_NAMES.)
import { Bots } from '@slopesque/engines';
import type { BotLevel } from '@slopesque/shared';

/** The robots' levels, weakest first, and their names. */
export const BOT_LEVELS: readonly BotLevel[] = ['facile', 'moyen', 'fort'];
export const LEVEL_NAMES: Record<BotLevel, string> = Bots.LEVELS;
