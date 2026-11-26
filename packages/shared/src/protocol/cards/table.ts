// The common card table: seats, the games it can play, the host's settings, and the intents every card game shares
// (deal, play, robots, seats).
import { z } from 'zod';
import type { PlayingCard } from './card.js';
import type { CoincheView } from './coinche.js';
import type { HoldemRules, HoldemView } from './holdem.js';
import type { TarotDealView } from './tarot.js';
import type { TdcRoundView } from './tdc.js';

export interface CardSeatView { id: string; user: string | null; credit: string | null; bot: string }
/** How many seats each card game can have (robots complete the free ones). */
export const CARD_PLAYERS = { tdc: [3, 4, 5, 6, 7, 8], tarot: [4, 5], holdem: [2, 3, 4, 5, 6, 7, 8], coinche: [4] } as const;
export type CardGameKey = keyof typeof CARD_PLAYERS;
export interface CardsView {
  game: CardGameKey;
  players: number;                       // the seats of the table on the table now
  settings: { tdc: number; tarot: number; holdem: number; coinche: number; bots?: 'facile' | 'moyen' | 'fort'; holdemRules?: HoldemRules; coincheTarget?: number; dealMode?: 'random' | 'classic' };   // dealMode: Tarot and Coinche   // the host's choice for each game, from the next deal; bots: the robots' level
  showTricks: boolean;                   // Tarot: the won tricks can be looked at
  seats: CardSeatView[];
  tdc: TdcRoundView | null;
  tarot: TarotDealView | null;
  holdem: HoldemView | null;
  coinche: CoincheView | null;
  next: { at: number; ready: string[] } | null;   // Coinche: the deal's count shown; the next deal when every seated player is ready (or at `at`)
  paid: Record<string, string | null>;   // the last round: who got each seat's points (null: a robot)
  turnSince: number;
  late: { seat: string; user: string; secs: number } | null;   // a player's turn has lasted 30 s: /kick possible
  art: Record<string, string>;           // Tarot: the room's pictures of the trumps (« 0 » the Excuse … « 21 »), their address
}
export const READY_CARD_GAMES = ['tdc', 'tarot', 'holdem', 'coinche'];
/** The card game an activity choice plays (the Trou du cul by default). */
export const cardGameOf = (a: { cardGame?: string }): CardGameKey => (a.cardGame === 'tarot' || a.cardGame === 'holdem' || a.cardGame === 'coinche' ? a.cardGame : 'tdc');

export const cardsIntents = {
  'cards:deal': z.object({}),
  'cards:play': z.object({ cards: z.array(z.string().max(4)).min(1).max(4) }),
  'cards:pass': z.object({}),
  'cards:bots': z.object({ level: z.enum(['facile', 'moyen', 'fort']) }),
  'cards:deal-mode': z.object({ mode: z.enum(['random', 'classic']) }),
  'cards:players': z.object({ game: z.enum(['tdc', 'tarot', 'holdem', 'coinche']), players: z.number().int().min(2).max(8) }),
  'table:join': z.object({}),
  'table:leave': z.object({}),
} as const;

export interface cardsResults {
  'cards:deal': null;
  'cards:play': null;
  'cards:pass': null;
  'cards:bots': null;
  'cards:deal-mode': null;
  'cards:players': null;
  'table:join': 'ok' | 'full';
  'table:leave': null;
}
}
