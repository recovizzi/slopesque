// The common card table: seats, the games it can play, the host's settings, and the intents every card game shares
// (deal, play, robots, seats).
import { Bots } from '@slopesque/engines';
import { z } from 'zod';
import { keysOf } from '../common.js';
import { COINCHE_GAME } from './coinche.js';
import { HOLDEM_GAME } from './holdem.js';
import { TAROT_GAME } from './tarot.js';
import { TDC_GAME } from './tdc.js';

/** What each card game declares in its own domain file (tdc.ts, tarot.ts…): its key, its name (the server's notices,
 *  the interface's choices: CARD_GAME_NAMES), its numbers of seats (robots complete the free ones), its ranking's name
 *  (SCORE_NAMES), the side the turn passes to (its official rules: the next seat is on a player's left — clockwise —
 *  or on his right — counter-clockwise; openspec: fix-seating-order). */
export interface CardGameEntry {
  readonly key: string;
  readonly name: string;
  readonly players: readonly number[];
  readonly score: string;
  readonly direction: 'left' | 'right';
}
/** The card games the table plays, in this order (the first: the cards' game when none is said, the table's first). A new game: its domain
 *  file declares its entry and its view (CardGameViews), and one line here. */
export const CARD_GAMES = [TDC_GAME, TAROT_GAME, HOLDEM_GAME, COINCHE_GAME] as const;
type Entry = (typeof CARD_GAMES)[number];
export type CardGameKey = Entry['key'];
/** The games' keys, for the intents' schemas (the activity choice, cards:players). */
export const CARD_GAME_KEYS = CARD_GAMES.map(g => g.key) as [CardGameKey, ...CardGameKey[]];
/** Every number of seats a game can have (cards:players: from the fewest to the most). */
const SEATS = CARD_GAMES.flatMap(g => g.players);

/** How many seats each card game can have (robots complete the free ones). */
export const CARD_PLAYERS = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.players])) as {
  [G in Entry as G['key']]: G['players'];
};
/** Each game's round as a seat sees it: every game's domain file adds its own (`declare module './table.js'`). */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface augmented by each game
export interface CardGameViews {}

export interface CardSeatView {
  id: string;
  user: string | null;
  credit: string | null;
  bot: string;
  /** The last player who sat there since the table was set (null: none): his own seat when he comes back. */
  held: string | null;
  /** When a player last left it, since the table was set (null: no player has left it): the seat a player takes. */
  freed: number | null;
}

/** The robots' levels (cards:bots), whatever the game: the engines' levels (Bots), which every game's robots play at. */
const BOT_LEVELS = keysOf(Bots.LEVELS);
export type BotLevel = Bots.Level;
/** The ways of dealing (cards:deal-mode): « random » (the pack shuffled each deal) or « classic » (as at a table: the
 *  tricks gathered, cut, dealt by packets). A game that deals « à l'ancienne » declares the setting (`dealMode`). */
const DEAL_MODES = ['random', 'classic'] as const;
export type DealMode = (typeof DEAL_MODES)[number];

/** The host's settings whatever the game: the robots' level. A game's own settings are added by its domain file
 *  (`declare module './table.js' { interface CardTableSettings { … } }`: the Hold'em's rules, the Coinche's target, the
 *  deal mode of the games dealt « à l'ancienne »). Each one always there: the default until the host chooses. */
export interface CardTableSettings {
  bots: BotLevel;
}
/** The table, whatever the game, then each game's round (null: none). A game's own fields sent with the table
 *  whatever the game played are added by its domain file (the Tarot's `showTricks`, the Coinche's `next`; the cards' `look`:
 *  decks.ts). */
export interface CardsTableView {
  game: CardGameKey;
  players: number; // the seats of the table on the table now
  /** The host's choice for each game (its number of seats), from the next deal, and the other settings. */
  settings: { [G in CardGameKey]: number } & CardTableSettings;
  seats: CardSeatView[];
  /** The players waiting for a seat, in their order (openspec: fix-seating-order, « Une table complète : attendre une
   *  place »): seated at the next deal, on a robot's seat or a seat added (up to the game's largest size). */
  waiting: string[];
  paid: Record<string, string | null>; // the last round: who got each seat's points (null: a robot)
  /** A deal (or a game, at the Hold'em and the Coinche) is being played: /kick serves (openspec: update-chat-commands). */
  round: boolean;
  turnSince: number;
  late: { seat: string; user: string; secs: number } | null; // a player's turn has lasted 30 s: /kick possible
}
export type CardsView = CardsTableView & { [G in CardGameKey]: CardGameViews[G] | null };
export const READY_CARD_GAMES: string[] = [...CARD_GAME_KEYS];
/** Each game's name (« Texas Hold'em »), as the server says it and the interface shows it. */
export const CARD_GAME_NAMES = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.name])) as {
  [G in Entry as G['key']]: G['name'];
};
/** The side each game's turn passes to (its official rules): the pills around a player are drawn that way. */
export const CARD_DIRECTIONS = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.direction])) as Record<
  CardGameKey,
  'left' | 'right'
>;
/** Each game's ranking's name (SCORE_NAMES). */
export const CARD_SCORE_NAMES = Object.fromEntries(CARD_GAMES.map(g => [g.key, g.score])) as Record<
  CardGameKey,
  string
>;

export const cardsIntents = {
  'cards:deal': z.object({}),
  'cards:play': z.object({ cards: z.array(z.string().max(4)).min(1).max(4) }),
  'cards:pass': z.object({}),
  'cards:bots': z.object({ level: z.enum(BOT_LEVELS) }),
  'cards:deal-mode': z.object({ mode: z.enum(DEAL_MODES) }),
  'cards:players': z.object({
    game: z.enum(CARD_GAME_KEYS),
    players: z
      .number()
      .int()
      .min(Math.min(...SEATS))
      .max(Math.max(...SEATS)),
  }),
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
  /** ok: seated; waiting: no robot's seat to take, waiting for the next deal; full: no seat and no waiting (the
   *  Hold'em). */
  'table:join': 'ok' | 'full' | 'waiting';
  /** Leaves my seat, or stops waiting for one. */
  'table:leave': null;
}
