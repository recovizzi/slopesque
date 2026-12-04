// The card table shared by the card games (openspec: define-game-concept, Cartes): its seats (players and robots),
// who got each seat's points, the clock of the turn, the robots' timers, the host's settings.
// Each game (cards/<game>) keeps its round and its own options (the Tarot's tricks shown) in its own
// slots and joins the table as a CardGame marked @TableGame(): the table names none (design decision 12). A game's own
// settings (the Hold'em's rules, the Coinche's target) are declared by its protocol domain (CardTableSettings) and read
// and written by its service; the table keeps them with the others, unread (CardsTable.saveSettings).
import { DiscoveryService } from '@nestjs/core';
import type { Table } from '@slopesque/engines';
import type { CardGameKey, CardsLook, CardsView, CardTableSettings } from '@slopesque/shared';
import type { RoomRt } from '../../rooms/room-rt.js';

export interface TableRt {
  game: CardGameKey;
  players: number;
  /** The host's choices (from the next deal), kept in the room's rules (`cards`): each game's seats, the robots'
   *  level, and each game's own settings. */
  settings: CardsView['settings'];
  seats: Table.CardSeat[];
  /** The players waiting for a seat, in their order (openspec: fix-seating-order, « Une table complète : attendre une
   *  place »): seated at the next deal (CardsTable.seatWaiting). */
  waiting: string[];
  /** The last round: who got each seat's points (null: a robot). */
  paid: Record<string, string | null>;
  /** The round's end counted (once). */
  settled: boolean;
  turnSince: number;
  /** The next step of the table (a robot's move, the next hand or deal). */
  robot: NodeJS.Timeout | null;
  /** A player's turn: « Exclure ? » shown after 30 s. */
  late: NodeJS.Timeout | null;
  /** What the table shows of the players' creations (openspec: add-decks-app): the host's choice, read again at each
   *  deal (look.service.ts). */
  look: CardsLook;
}
declare module '../../rooms/room-rt.js' {
  interface RoomSlots {
    cards: TableRt;
  }
}

export type CardMove = { play: string[] } | { pass: true };

/** Marks a CardGame provider: the table finds it by Nest's discovery (CardsTable.onModuleInit) once its module is
 *  imported (activities/activities.module.ts). */
export const TableGame = DiscoveryService.createDecorator<void>();

/** A card game at the table: what the table asks of it (its words, its seats, its round, its turn, its view) and its
 *  steps. */
export interface CardGame {
  readonly key: CardGameKey;
  /** Its name (« Texas Hold'em »): the host's notices, the activity's label. */
  readonly name: string;
  /** Its round, as a change of activity or a restart cancels it (« la donne de Tarot »). */
  readonly round: string;
  /** The round from which the host's new number of seats applies, when one is being played (« la donne suivante »). */
  readonly nextRound: string;
  /** Its numbers of seats (CARD_PLAYERS) in words, for a host asking another (« Le Tarot se joue à 4 ou à 5. »). */
  readonly seatsRule: string;
  /** Its number of seats until the host chooses. */
  readonly defaultPlayers: number;
  /** Its own settings until the host chooses (the Hold'em's rules, the Coinche's target): the view always has them. */
  readonly defaultSettings?: Partial<CardTableSettings>;
  /** A player finding no robot's seat never waits for one (the Hold'em: a game of elimination is joined only on a
   *  seat still in it): « Table complète ». */
  readonly noWaiting?: true;
  /** It can be dealt « à l'ancienne » (cards:deal-mode): it reads the host's way of dealing (its `dealMode` setting)
   *  at each deal. */
  readonly classicDeal?: true;
  /** Its slot in a room that starts being played: no round. */
  init(rt: RoomRt): void;
  /** Right after init: what it takes back from the database. */
  restore?(rt: RoomRt): Promise<void>;
  /** Its round dropped (another table, or the activity changed during it). */
  clear(rt: RoomRt): void;
  /** A round is being played. */
  inRound(rt: RoomRt): boolean;
  /** A round is on the table: being played, or over and its results shown (until the next deal or a new table). */
  dealt(rt: RoomRt): boolean;
  /** The seat whose turn it is. */
  turn(rt: RoomRt): string | null;
  /** Its part of the table's view (CardsView), as this seat may see it (null: a spectator): its round, and its own
   *  options whatever the game played (the Tarot's showTricks). */
  view(rt: RoomRt, seat: string | null): Partial<CardsView>;
  /** The seats no player may take (Hold'em: eliminated), or null. */
  out?(rt: RoomRt): string[] | null;
  /** « Distribuer » (the host). A new deal (a new hand at the Hold'em) calls CardsTable.dealing() first. */
  deal(rt: RoomRt): Promise<void>;
  /** cards:play / cards:pass. */
  move(rt: RoomRt, me: string, move: CardMove): Promise<void>;
  /** After a move or a change of seats: the clock of the turn, the round's end, the robots. */
  after(rt: RoomRt, before?: string | null): Promise<void>;
}

/** The chat's lines when the seats are freed (openspec: fix-seating-order): another game, another activity. */
export const SEATS_FREED = {
  game: 'Changement de jeu : les places sont libres, chacun reprend une place (« Prendre une place »).',
  activity:
    "Changement d'activité : les places de la table de cartes sont libres, chacun en reprendra une (« Prendre une place »).",
};
