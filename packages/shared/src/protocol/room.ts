// The room: its full state, members, accounts, the numbered events, the activity choice, and the intents that act on
// the room itself (join, profile, host, votes, credit, activity).
import { z } from 'zod';
import type { ChatPage, EmojiView, GifRef, MessageView, Quote, StickerView } from './chat.js';
import { COINCHE_GAME } from './cards/coinche.js';
import { HOLDEM_GAME } from './cards/holdem.js';
import { TAROT_GAME } from './cards/tarot.js';
import { TDC_GAME } from './cards/tdc.js';
import { CARD_GAME_KEYS, CARD_GAME_NAMES, CARD_PLAYERS, type CardGameKey, type CardsView } from './cards/table.js';
import { keysOf, literals, same } from './common.js';
import { DISK_MODE_NAMES, DISK_MODES, type DiskMode, type DiskView } from './disk.js';
import type { PollView } from './poll.js';
import type { WheelView } from './wheel.js';

// ------------------------------------------------------------------ data sent to the client
export interface AccountView {
  id: string;
  name: string;
  gifFavorites: GifRef[];
  hue: number | null;
  quick: string | null;
  rooms: SavedRoom[];
}
export interface SavedRoom {
  key: string;
  name: string;
  pending: boolean;
}

export type Presence = 'here' | 'away' | 'gone';
export interface MemberView {
  id: string;
  name: string;
  hue: number;
  photo: string | null;
  presence: Presence;
  awaySince: number | null;
  playing: boolean;
  scores: Record<string, number>; // the ranking of each game: its score key (scoreKey: disk, and each card game's)
  credit: number;
  joinedAt: number;
}

export interface RoomState {
  seq: number;
  room: { key: string; name: string; createdAt: number };
  me: string;
  hostId: string | null;
  members: MemberView[];
  chat: ChatPage;
  stickers: StickerView[];
  emoji: EmojiView[];
  activity: ActivityChoice;
  scope: string; // the activity's session (« cards#12 »): its system lines are shown during it only
  notice: { id: string; title: string; text: string } | null; // the server restarted during a game: it is lost (a window, once)
  disk: DiskView;
  poll: PollView;
  wheel: WheelView;
  cards: CardsView;
  web: Record<string, string>; // each integration's address, checked by the host (default: its own)
  serverTime: number;
}

export type RoomEvent =
  | { type: 'message'; message: MessageView }
  | { type: 'message-removed'; id: number }
  | { type: 'reactions'; id: number; reactions: Record<string, string[]> }
  | { type: 'member'; member: MemberView }
  | { type: 'host'; hostId: string | null }
  | { type: 'message-updated'; message: MessageView }
  /** A message edited by its author (openspec: add-message-edit): the message in its place (same id), and its new quote,
   *  for every reply that quotes it (`reply.id`). */
  | { type: 'message-edited'; message: MessageView; quote: Quote }
  | { type: 'stickers'; stickers: StickerView[] }
  | { type: 'emoji'; emoji: EmojiView[] }
  | { type: 'activity'; activity: ActivityChoice; scope: string }
  | { type: 'disk'; disk: DiskView }
  | { type: 'poll'; poll: PollView }
  | { type: 'wheel'; wheel: WheelView }
  | { type: 'cards'; cards: CardsView }
  | { type: 'web'; web: Record<string, string> };

/** Each activity's name, as the server says it and the interface shows it, in the protocol's order: the one list of
 *  the activities (the activity choice's schema, READY_ACTIVITIES). */
export const ACTIVITY_NAMES = {
  chat: 'Chat',
  disk: 'Demi-disque',
  poll: 'Sondage',
  wheel: 'Roulette',
  cards: 'Cartes',
  lowtide: 'Low Tide',
} as const;
const ACTIVITIES = keysOf(ACTIVITY_NAMES);
/** A card game chosen, with its number of players: one of its seats (its catalogue's), or null (the table's, unchanged). */
const cardsVariant = <K extends string, P extends readonly [number, ...number[]]>(g: { key: K; players: P }) =>
  z.object({ activity: z.literal('cards'), cardGame: z.literal(g.key), players: literals(g.players).nullable() });
/** An activity and its format (/activity, the host's choice; the activity played, kept in the room's rules): one
 *  variant per activity, each with exactly its own fields (openspec: update-protocol-v2, decision 9). The Demi-disque's
 *  mode (null: the one it has); the card game, always one, with its number of players (null: the table's; every game
 *  since update-chat-commands, decision 8). Only the activities in READY_ACTIVITIES can be chosen. */
export const activityChoice = z.discriminatedUnion('activity', [
  z.object({ activity: z.literal('chat') }),
  z.object({ activity: z.literal('disk'), mode: z.enum(DISK_MODES).nullable() }),
  z.object({ activity: z.literal('poll') }),
  z.object({ activity: z.literal('wheel') }),
  z.discriminatedUnion('cardGame', [
    cardsVariant(TDC_GAME),
    cardsVariant(TAROT_GAME),
    cardsVariant(HOLDEM_GAME),
    cardsVariant(COINCHE_GAME),
  ]),
  z.object({ activity: z.literal('lowtide') }),
]);
export type ActivityChoice = z.infer<typeof activityChoice>;
same<ActivityChoice['activity'], (typeof ACTIVITIES)[number]>(true); // one variant per activity of the catalogue
same<Extract<ActivityChoice, { activity: 'cards' }>['cardGame'], CardGameKey>(true); // one variant per card game
/** The activities the V1 can play now (grows with the milestones): all of them. */
export const READY_ACTIVITIES: ActivityChoice['activity'][] = [...ACTIVITIES];
/** The cards with this game, at this number of players (one of its seats; null: the table's, unchanged). */
export const cardsChoice = (game: CardGameKey, players: number | null = null) =>
  ({ activity: 'cards', cardGame: game, players }) as ActivityChoice;
/** The card game an activity plays: the cards' own; another activity: the first game, the Trou du cul. */
export const cardGameOf = (a: ActivityChoice): CardGameKey => (a.activity === 'cards' ? a.cardGame : CARD_GAME_KEYS[0]);

/** What the room plays now beyond its activity, for sameChoice and choiceLabel: each card game's number of seats (the
 *  table's settings), the Demi-disque's mode (its pending one first). */
export interface PlayedFormats {
  seats: Record<CardGameKey, number>;
  diskMode: DiskMode;
}
/** A choice as it would be played: the table's number of players for a card game chosen without one, the Demi-disque's
 *  mode for one chosen without. */
export function resolveChoice(c: ActivityChoice, table: PlayedFormats): ActivityChoice {
  if (c.activity === 'cards' && c.players === null) return cardsChoice(c.cardGame, table.seats[c.cardGame]);
  if (c.activity === 'disk' && c.mode === null) return { activity: 'disk', mode: table.diskMode };
  return c;
}
/** The choice would change nothing (openspec: update-chat-commands, decision 9): the activity played now, in the same
 *  format — the same card game at the same number of players, the same Demi-disque mode; an activity without a format
 *  is itself. The window greys it, /activity says so, the server refuses it. */
export function sameChoice(now: ActivityChoice, to: ActivityChoice, table: PlayedFormats) {
  if (now.activity !== to.activity) return false;
  const a = resolveChoice(to, table);
  if (a.activity === 'cards')
    return now.activity === 'cards' && now.cardGame === a.cardGame && a.players === table.seats[a.cardGame];
  if (a.activity === 'disk') return a.mode === table.diskMode;
  return true;
}
/** A choice as the chat says it: « Tarot à 5 » (a game with several numbers of players, chosen with one), « Coinche »,
 *  « Demi-disque · Amphithéâtre », « Sondage ». */
export function choiceLabel(c: ActivityChoice) {
  if (c.activity === 'cards') {
    const name = CARD_GAME_NAMES[c.cardGame];
    return c.players !== null && CARD_PLAYERS[c.cardGame].length > 1 ? `${name} à ${c.players}` : name;
  }
  if (c.activity === 'disk' && c.mode) return `${ACTIVITY_NAMES.disk} · ${DISK_MODE_NAMES[c.mode]}`;
  return ACTIVITY_NAMES[c.activity];
}
export type SequencedEvent = RoomEvent & { seq: number };

export const roomIntents = {
  'room:check': z.object({ key: z.string().max(16) }),
  // after: the last message the device kept (only what follows is sent: ChatPage.since); null: none kept
  'room:join': z.object({ key: z.string().max(16), after: z.number().int().nonnegative().nullable() }),
  'room:leave': z.object({}),
  'profile:update': z.object({
    name: z.string().trim().max(20).optional(),
    hue: z.number().int().min(0).max(359).nullable().optional(),
    quick: z.string().max(32).nullable().optional(),
  }),
  'rooms:save': z.object({
    rooms: z.array(z.object({ key: z.string().max(16), name: z.string().max(40), pending: z.boolean() })).max(100),
  }),
  'account:find': z.object({ code: z.string().max(64), resume: z.boolean() }), // resume: taking an account back (its wrong codes count)
  'account:renew': z.object({ code: z.string().max(64) }),
  'host:give': z.object({ to: z.string().uuid() }),
  'vote:cast': z.object({ id: z.number().int().positive(), yes: z.boolean() }),
  'host:ask': z.object({}),
  'activity:choose': z.object({ choice: activityChoice }),
  'credit:give': z.object({
    to: z.string().uuid(),
    delta: z
      .number()
      .int()
      .min(-1000)
      .max(1000)
      .refine(n => n !== 0),
  }),
  'kick:ask': z.object({ name: z.string().max(20).nullable() }), // null: the player whose turn has lasted (cards)
} as const;

export interface RoomResults {
  'room:check': 'ok' | 'unknown';
  'room:join': RoomState;
  'room:leave': null;
  'profile:update': AccountView;
  'rooms:save': null;
  // triesLeft: a wrong code counted (null: not counted); retryIn: the next try waits (ms; null: it doesn't)
  'account:find': {
    exists: boolean;
    retired: boolean;
    name: string | null;
    triesLeft: number | null;
    retryIn: number | null;
  };
  'account:renew': null;
  'host:give': null;
  'vote:cast': null;
  'host:ask': 'already' | 'taken';
  'activity:choose': 'applied' | 'vote';
  'credit:give': null;
  'kick:ask': 'vote';
}
