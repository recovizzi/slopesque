// The Palmares (the rankings kept with the room): one result per round, the ranking key of an activity, and the reset.
import type { Tdc } from '@slopesque/engines';
import { z } from 'zod';
import { cardGameOf } from './cards/table.js';

/** The ranking an activity shows (and resets): each game its own; null: an activity without points. */
export const scoreKey = (a: { activity: string; cardGame?: string }) => (a.activity === 'disk' ? 'disk' : a.activity === 'cards' ? cardGameOf(a) : null);
export const SCORE_NAMES: Record<string, string> = { disk: 'du Demi-disque', tdc: 'du Trou du cul', tarot: 'du Tarot', holdem: 'du Texas Hold\'em', coinche: 'de la Coinche' };
/** One player's result in one round (the Palmarès, kept with the room). */
export interface PalmaresEvent {
  at: number; game: 'disk' | 'tdc' | 'tarot' | 'holdem' | 'coinche'; id: string; name: string; hue: number; won: boolean;
  pts?: number; perfect?: boolean; role?: Tdc.Role; taker?: boolean; partner?: boolean; place?: number; of?: number;
  humans?: number;
  account: string;   // the player's account id (kept in the row's data, sent as is next to `id`)
}

export const palmaresIntents = {
  'palmares:get': z.object({}),
  'game:reset': z.object({}),
} as const;

export interface PalmaresResults {
  'palmares:get': PalmaresEvent[];
  'game:reset': null;
}
