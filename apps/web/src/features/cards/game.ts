// The contract of a card game on the web (openspec refactor-web-registries), the interface's half of the server's
// `CardGame<M>` (apps/server/src/activities/cards/table.ts): what the common table — the stage (CardsStage), the queue
// of views (useCardsQueue), the seats before the deal (PreDeal), Partie (settings/), the /activity window and command
// (activity.tsx) — asks of each game. A game's folder exports its entry (`<jeu>/game.tsx`, typed `CardGameUi<'<jeu>'>`)
// and one line of games.ts lists it: the common table names no game (scripts/registry-boundaries.mjs).
import type { ComponentType, ReactElement, ReactNode, RefObject } from 'react';
import type { CardGameKey, CardGameViews, CardSeatView, CardsView, MemberView } from '@slopesque/shared';
import type { JoinSeats, Late, TableActions, WhoOf } from './model';
import type { GameSettings } from './settings/fields';

/** A game's round, as its own field of the table's view carries it (CardsView[key], when it is not null). */
export type GameView<K extends CardGameKey> = CardGameViews[K];

/** What the queue of views keeps for a game beside the view it shows: its own pieces' state, which its steps change
 *  and its table reads (the Hold'em: the pot being paid, the hands just turned over; the Coinche: the deal whose
 *  count is in the foreground). A game with one declares it from its folder
 *  (`declare module '../game' { interface CardGameQueues { holdem: HoldemQueue } }`); the others keep null. */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type -- an interface augmented by each game
export interface CardGameQueues {}
export type QueueOf<K extends CardGameKey> = K extends keyof CardGameQueues ? CardGameQueues[K] : null;
/** Every game's queue state (the queue keeps them all: a game played again finds its own). */
export type QueueStates = { [K in CardGameKey]: QueueOf<K> };

/** What every table gets from the stage; a game's entry draws its own table from it. */
export interface CardTableProps<K extends CardGameKey> {
  /** Its round (the table plays this game, the one the host chose). */
  view: GameView<K>;
  /** The whole table: its seats, settings, and what every game's view adds (the Tarot's tricksVisible, the Coinche's
   *  next deal, the last round's points…). */
  c: CardsView;
  /** My seat ('': watching) and my account. */
  seat: string;
  me: string;
  host: boolean;
  who: WhoOf;
  /** The room's members by account. */
  members: ReadonlyMap<string, MemberView>;
  /** A player's turn lasting (not mine). */
  late: Late | null;
  /** The seats a watcher could take among `seats` (all of the table's by default): joinSeats, with the game's wait
   *  for a seat (`noWaiting`). */
  join: (seats?: CardSeatView[]) => JoinSeats;
  /** The trick just completed, still on the table (before it goes to its winner). */
  showLast: boolean;
  /** The player whose won tricks are shown (hovering his pill, or my pile). */
  wonView: string | null;
  /** What the queue keeps for it. */
  queue: QueueOf<K>;
  act: TableActions;
}

/** A play on the table: its seat and its cards (by id), flown from the seat (or my hand) to their place. */
export interface Play {
  by: string;
  cards: { id: string }[];
}

/** The cards a game plays on the table, for the common flights (cards-anim.ts): the same deal in two rounds (a new
 *  deal: nothing flies), the plays on the table in their order (the trick taken last, then the current one), and the
 *  trick just taken (shown, then gathered to its winner's seat; null: none). */
export interface CardFlights<K extends CardGameKey> {
  sameDeal: (a: GameView<K>, b: GameView<K>) => boolean;
  plays: (v: GameView<K>) => Play[];
  taken?: (a: GameView<K>, b: GameView<K>) => string | null;
}

/** What the queue of views lends a game's step: the names in a view, the announcements over the table, the view
 *  shown, the common flights, the game's own queue state. */
export interface QueueTools<K extends CardGameKey> {
  /** My account. */
  me: string;
  /** A seat's name in a view (« Toi » for me). */
  nameIn: (v: CardsView) => (seat: string) => string;
  /** An announcement over the table (a new one each time: its animation replays). */
  said: (n: ReactNode) => ReactElement;
  /** Said, the table waiting. */
  hold: (a: ReactElement, ms: number) => Promise<void>;
  /** Said a moment while the table goes on. */
  flash: (a: ReactElement, ms: number) => void;
  setAnnounce: (a: ReactElement | null) => void;
  /** The view shown at once. */
  show: (v: CardsView) => void;
  /** The cards played since `prev` fly to their place in `next` (shown meanwhile), and a trick just taken goes to its
   *  winner. */
  fly: (el: HTMLElement, prev: CardsView, next: CardsView, f: CardFlights<K>) => Promise<void>;
  /** The pieces on their way (selectors), hidden at their place until they land. */
  hideSel: RefObject<Set<string>>;
  /** The game's queue state changed. */
  update: (f: (s: QueueOf<K>) => QueueOf<K>) => void;
}

/** A game's steps in the queue of views (useCardsQueue): the queue plays each new view of the table in turn, by the
 *  step of the game it shows. */
export interface GameSteps<K extends CardGameKey> {
  /** Its queue state when the stage opens on `c`. */
  initial: (c: CardsView) => QueueOf<K>;
  /** A view of it about to be shown after `prev` (any game's): its queue state (the Hold'em: the hands just turned
   *  over; `seat`: mine in it). */
  showing?: (s: QueueOf<K>, prev: CardsView, next: GameView<K>, seat: string) => QueueOf<K>;
  /** From `prev` to `next` (its round in it: `view`): its flights (most games: `q.fly` with its CardFlights), then
   *  what it announces, the table waiting. */
  step: (q: QueueTools<K>, el: HTMLElement, prev: CardsView, next: CardsView, view: GameView<K>) => Promise<void>;
  /** The queue too far behind, `v` shown at once (`was`: the view shown before): what it still says or sets. */
  behind?: (q: QueueTools<K>, was: CardsView, v: CardsView) => void;
}

/** A card game, as the interface knows it. Its name, seats and direction are the protocol's (CARD_GAMES). */
export interface CardGameUi<K extends CardGameKey> {
  key: K;
  /** Its table, drawn from the stage's props. */
  Table: ComponentType<CardTableProps<K>>;
  /** Its rules (a RulesModal). */
  Rules: ComponentType<{ onClose: () => void }>;
  steps: GameSteps<K>;
  /** Before its first deal: its title (« Tarot à 5 »; none: its name and its number of seats). */
  title?: (settings: CardsView['settings']) => string;
  /** A game of elimination: no wait for a seat (a full table is full). */
  noWaiting?: boolean;
  /** Its round, as the wait for a seat says it (« la manche », « la donne »). */
  round: string;
  /** What « Joueurs » waits for: « À partir de la donne suivante » (« partie », « donne »). */
  next: string;
  /** Partie: what it is (« Jeu »). */
  help: string;
  /** Partie: what a number of seats means at it, after the number (« (le preneur appelle un Roi) »), and in short
   *  for the others (« · Roi appelé »); '' : nothing. */
  players: { note: (n: number) => string; short?: (n: number) => string };
  /** Partie: its own settings (null: none). */
  settings: GameSettings | null;
  /** The /activity window: its line. */
  pick: string;
  /** The /activity command: its code, the names typed (normalised: no accents, lower case) and its place among the
   *  suggestions (the lowest first: the command keeps its own order, Trou du cul, Tarot, Coinche, Hold'em). */
  command: { code: string; names: string[]; rank: number };
}

/** Every game's entry, by key (games.ts). */
export type CardGames = { [K in CardGameKey]: CardGameUi<K> };
