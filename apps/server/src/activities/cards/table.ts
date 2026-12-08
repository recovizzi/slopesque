// The card table shared by the card games (openspec: define-game-concept, Cartes): its seats (players and robots),
// who got each seat's points, the clock of the turn, the robots' timers, the host's settings.
// Each game (cards/<game>) keeps its round and its own options (the Tarot's tricks shown) in its own
// slots and joins the table as a CardGame marked @TableGame(): the table names none (design decision 12). The table runs
// every round's lifecycle (rounds.ts); a game gives only its rules, by the CardGame's hooks. A game's own
// settings (the Hold'em's rules, the Coinche's target) are declared by its protocol domain (CardTableSettings) and read
// and written by its service; the table keeps them with the others, unread (CardsTable.saveSettings).
import { DiscoveryService } from '@nestjs/core';
import type { Table } from '@slopesque/engines';
import type { CardGameKey, CardsLook, CardsView, CardTableSettings } from '@slopesque/shared';
import type { PalmaresData } from '../../db/schema.js';
import type { RoomRt } from '../../rooms/room-rt.js';

export interface TableRt {
  game: CardGameKey;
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

/** What follows a move the rules accepted: the chat's lines that tell it are said, then it gives the pause the tables
 *  take to show it, in robots' delays (1: none of its own). */
export type Aftermath = () => Promise<number>;

/** What the table does after a step of the round (CardGame.next): wait for the move of the seat whose turn it is — a
 *  robot plays after `ms`, a player is waited for (« Exclure ? » after 30 s) —, deal the round's next deal (`next`)
 *  or a new round (`new`: the Tarot when everyone passed) after `ms` (`what`: for the log), or nothing. */
export type Next = { turn: string; ms: number } | { deal: 'next' | 'new'; what: string; ms: number } | null;

/** A count due (CardGame.count): each seat's points and its Palmarès entry, in the order the chat says them (none: a
 *  deal nobody took), and the chat's lines that tell it, read once paid. */
export interface Count {
  rows: { seat: string; pts: number; record: Omit<PalmaresData, 'player' | 'humanCount'> }[];
  lines(): Promise<string[]>;
}

/** A card game at the table: its words, its round's state, and its rules at each step of the round's lifecycle,
 *  which the table runs for every game (rounds.ts: a new round, the next deal, a player's or a robot's move, what
 *  comes next, the count; openspec: refactor-card-rounds). `M`: a move by its rules. */
export interface CardGame<M = unknown> {
  readonly key: CardGameKey;
  /** Its name (« Texas Hold'em »): the host's notices, the activity's label. */
  readonly name: string;
  /** Its round, as a change of activity or a restart cancels it (« la donne de Tarot »). */
  readonly round: string;
  /** The round from which the host's new number of seats applies, when one is being played (« la donne suivante »). */
  readonly nextRound: string;
  /** « Distribuer » refused while a round is being played (« Une donne est en cours. »). */
  readonly busy: string;
  /** Its numbers of seats (CARD_PLAYERS) in words, for a host asking another (« Le Tarot se joue à 4 ou à 5. »). */
  readonly seatsRule: string;
  /** Its number of seats until the host chooses. */
  readonly defaultPlayers: number;
  /** Its own settings until the host chooses (the Hold'em's rules, the Coinche's target): the view always has them. */
  readonly defaultSettings?: Partial<CardTableSettings>;
  /** A player finding no robot's seat never waits for one (the Hold'em: a game of elimination is joined only on a
   *  seat still in it): « Table complète ». */
  readonly noWaiting?: true;
  /** It can be dealt « à l'ancienne » (cards:set-deal-mode): it reads the host's way of dealing (its `dealMode` setting)
   *  at each deal. */
  readonly classicDeal?: true;
  /** A round of several deals whose points are counted at each deal (the Coinche): each deal's points go to whoever
   *  sits at the seat when it is dealt. Otherwise a round is counted once, at its end (the Hold'em's whole game). */
  readonly countsEachDeal?: true;

  // ---------------------------------------------------------------- its round's state (rt.slots.<game>)
  /** Its slot in a room that starts being played: no round. */
  init(rt: RoomRt): void;
  /** Right after init: what it takes back from the database. */
  restore?(rt: RoomRt): Promise<void>;
  /** Its round dropped (another table, or the activity changed during it). */
  clear(rt: RoomRt): void;
  /** Its round on the table — being played, or over and its results shown, until the next one or a new table —, the
   *  same object from its deal to its end; null: none. */
  state(rt: RoomRt): object | null;
  /** A round is being played. */
  inRound(rt: RoomRt): boolean;
  /** The seat whose move the round waits for (null: none, the round over or between two deals). */
  turn(rt: RoomRt): string | null;
  /** Its part of the table's view (CardsView), as this seat may see it (null: a spectator): its round, and its own
   *  options whatever the game played (the Tarot's tricksVisible). */
  view(rt: RoomRt, seat: string | null): Partial<CardsView>;
  /** The seats no player may take (Hold'em: eliminated), or null. */
  out?(rt: RoomRt): string[] | null;

  // ---------------------------------------------------------------- its rules at each step (rounds.ts)
  /** A new round on the table's seats (prepared, the players waiting seated, each seat credited): its state and first
   *  deal; the chat's lines that open it, said once the room plays it. */
  start(rt: RoomRt): Promise<string[]>;
  /** A round of several deals, between two of them: the next deal by its rules, run once the table is ready for it
   *  (the players waiting seated, the cards' look read again), with the chat's lines it says; null when the round ends
   *  instead (the Hold'em: no seat still in belongs to a player). */
  nextDeal?(rt: RoomRt): (() => string[]) | null;
  /** A move at this seat by its rules, a player's or a robot's: null when they refuse it (the round unchanged), else
   *  what follows it. */
  play(rt: RoomRt, seat: string, move: M): Aftermath | null;
  /** Why the rules refused a player's move (said to him). */
  refused(rt: RoomRt, seat: string, move: M): string;
  /** cards:play or cards:pass as a move of the game (a UserError when the game plays otherwise). */
  cardMove(rt: RoomRt, seat: string, move: CardMove): M;
  /** A robot's move at its turn, decided on its seat's view at the host's level (what it shows first is said: the
   *  Tarot's poignée). */
  decide(rt: RoomRt, seat: string): M | Promise<M>;
  /** The first move its rules allow at this seat (the engines' firstLegal): a robot's when the rules refuse its own. */
  firstLegal(rt: RoomRt, seat: string): M;
  /** What comes after a step (a move with its pause, a change of seats), read at once, before anything is said. */
  next(rt: RoomRt, pause: number): Next;
  /** What the chat says of the round's progress after a step, before its count, once (the Hold'em: the players out
   *  at a hand's end). */
  progress?(rt: RoomRt): Promise<void>;
  /** The count due now (a deal or a round over), or null; the table makes it once (`settled`). */
  count(rt: RoomRt): Count | null;
}

/** The chat's lines when the seats are freed (openspec: fix-seating-order): another game, another activity. */
export const SEATS_FREED = {
  game: 'Changement de jeu : les places sont libres, chacun reprend une place (« Prendre une place »).',
  activity:
    "Changement d'activité : les places de la table de cartes sont libres, chacun en reprendra une (« Prendre une place »).",
};
