// The Palmares (the rankings kept with the room): one result per round, the ranking key of an activity, and the reset.
import type { Tdc } from '@slopesque/engines';
import { z } from 'zod';
import { CARD_SCORE_NAMES, type CardGameKey } from './cards/table.js';
import { DISK_SCORE_NAME } from './disk.js';
import type { ActivityChoice } from './room.js';

/** The ranking an activity shows (and resets): each game its own; null: an activity without points. */
export type ScoreKey = 'disk' | CardGameKey;
export const scoreKey = (a: ActivityChoice): ScoreKey | null =>
  a.activity === 'disk' ? 'disk' : a.activity === 'cards' ? a.cardGame : null;
/** Each ranking's name, as its domain declares it (« Le classement du Tarot… »). */
export const SCORE_NAMES: Record<ScoreKey, string> = { disk: DISK_SCORE_NAME, ...CARD_SCORE_NAMES };
/** One player's result in one round (the Palmarès, kept with the room). */
export interface PalmaresEvent {
  at: number;
  game: ScoreKey;
  id: string;
  name: string;
  hue: number;
  won: boolean;
  pts?: number;
  perfect?: boolean;
  role?: Tdc.Role;
  taker?: boolean;
  partner?: boolean;
  place?: number;
  of?: number;
  humans?: number;
  account: string; // the player's account id (kept in the row's data, sent as is next to `id`)
}

export const palmaresIntents = {
  'palmares:list': z.object({}),
  'score:reset': z.object({}),
} as const;

export interface PalmaresResults {
  'palmares:list': PalmaresEvent[];
  'score:reset': null;
}
