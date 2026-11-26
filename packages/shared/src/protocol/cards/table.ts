// The common card table: seats, the games it can play, the host's settings, and the intents every card game shares
// (deal, play, robots, seats).
import { z } from 'zod';
import { COINCHE_GAME } from './coinche.js';
import { HOLDEM_GAME, type HoldemRules } from './holdem.js';
import { TAROT_GAME } from './tarot.js';
import { TDC_GAME } from './tdc.js';

/** What each card game declares in its own domain file (tdc.ts, tarot.ts…): its key, its name (the server's notices,
 *  the interface's choices: CARD_GAME_NAMES), its numbers of seats (robots complete the free ones), its ranking's name
 *  (SCORE_NAMES). */
export interface CardGameEntry {
  readonly key: string;
  readonly name: string;
  readonly players: readonly number[];
  readonly score: string;
}
/** The card games the table plays, in this order (the first: an activity choice's default). A new game: its domain
 *  file declares its entry and its view (CardGameViews), and one line here. */
export const CARD_GAMES = [TDC_GAME, TAROT_GAME, HOLDEM_GAME, COINCHE_GAME] as const;
type Entry = (typeof CARD_GAMES)[number];
export type CardGameKey = Entry['key'];
/** The games' keys, for the intents' schemas (the activity choice, cards:players). */
export const CARD_GAME_KEYS = CARD_GAMES.map(g => g.key) as [CardGameKey, ...CardGameKey[]];
const isCardGame = (k: string | undefined): k is CardGameKey => CARD_GAME_KEYS.some(g => g === k);

/** How many seats each card game can have (robots complete the free ones). */
export const CARD_PLAYERS = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.players])) as {
  [G in Entry as G['key']]: G['players'];
};
/** Each game's round as a seat sees it: every game's domain file adds its own (`declare module './table.js'`). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface CardGameViews {}

export interface CardSeatView {
  id: string;
  user: string | null;
  credit: string | null;
  bot: string;
}
/** The table, whatever the game, then each game's round (null: none). A game's own options sent with the table
 *  whatever the game played are added by its domain file (the Tarot's `showTricks`, `art`). */
export interface CardsTableView {
  game: CardGameKey;
  players: number; // the seats of the table on the table now
  /** The host's choice for each game (its number of seats), from the next deal; bots: the robots' level; dealMode:
   *  Tarot and Coinche. */
  settings: { [G in CardGameKey]: number } & {
    bots?: 'facile' | 'moyen' | 'fort';
    holdemRules?: HoldemRules;
    coincheTarget?: number;
    dealMode?: 'random' | 'classic';
  };
  seats: CardSeatView[];
  /** Coinche: the deal's count shown; the next deal when every seated player is ready (or at `at`). */
  next: { at: number; ready: string[] } | null;
  paid: Record<string, string | null>; // the last round: who got each seat's points (null: a robot)
  turnSince: number;
  late: { seat: string; user: string; secs: number } | null; // a player's turn has lasted 30 s: /kick possible
}
export type CardsView = CardsTableView & { [G in CardGameKey]: CardGameViews[G] | null };
export const READY_CARD_GAMES: string[] = [...CARD_GAME_KEYS];
/** The card game an activity choice plays (the first game, the Trou du cul, by default). */
export const cardGameOf = (a: { cardGame?: string }): CardGameKey =>
  isCardGame(a.cardGame) ? a.cardGame : CARD_GAME_KEYS[0];
/** Each game's name (« Texas Hold'em »), as the server says it and the interface shows it. */
export const CARD_GAME_NAMES = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.name])) as {
  [G in Entry as G['key']]: G['name'];
};
/** Each game's ranking's name (SCORE_NAMES). */
export const CARD_SCORE_NAMES = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.score])) as Record<
  CardGameKey,
  string
>;

export const cardsIntents = {
  'cards:deal': z.object({}),
  'cards:play': z.object({ cards: z.array(z.string().max(4)).min(1).max(4) }),
  'cards:pass': z.object({}),
  'cards:bots': z.object({ level: z.enum(['facile', 'moyen', 'fort']) }),
  'cards:deal-mode': z.object({ mode: z.enum(['random', 'classic']) }),
  'cards:players': z.object({ game: z.enum(CARD_GAME_KEYS), players: z.number().int().min(2).max(8) }),
  'table:join': z.object({}),
  'table:leave': z.object({}),
} as const;

export interface CardsResults {
  'cards:deal': null;
  'cards:play': null;
  'cards:pass': null;
  'cards:bots': null;
  'cards:deal-mode': null;
  'cards:players': null;
  'table:join': 'ok' | 'full';
  'table:leave': null;
}
