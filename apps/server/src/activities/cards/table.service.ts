// The card table every card game plays on: its seats, the round's game and its lifecycle (rounds.ts), what each player
// sees of it, whose turn has lasted too long. The games depend on it; it knows them only as CardGames, found by Nest's
// discovery (@TableGame()): it names none.
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { KICK_AFTER_MS, Table } from '@slopesque/engines';
import { CARD_GAMES, CARD_PLAYERS, type BotLevel, type CardGameKey, type CardsView } from '@slopesque/shared';
import { ENV, type Env } from '../../config/config.module.js';
import { discovered } from '../../discovered.js';
import { Listeners } from '../../listeners.js';
import { ActivitySwitch } from '../../rooms/activity-switch.service.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import { activityOf } from '../../rooms/room-rules.js';
import { Scores } from '../../rooms/scores.service.js';
import { Palmares } from '../palmares/palmares.service.js';
import { TableRounds } from './rounds.js';
import { readSavedCards, readSavedGame } from './saved.js';
import { TableSeating } from './seating.js';
import { TableGame, type CardGame, type CardMove, type TableRt } from './table.js';

declare module '../../rooms/saved-rules.js' {
  interface RoomRules {
    /** The host's settings of the table (open: a game's key may be unknown to this version). */
    cards?: Partial<TableRt['settings']>;
    /** The game the table played last: a key, read back only if a game of this version has it. */
    cardGame?: string;
  }
}

const isCardGame = (x: unknown): x is CardGame =>
  typeof x === 'object' && x !== null && 'key' in x && 'start' in x && 'view' in x;
/** The protocol's order of the games (CARD_PLAYERS): each seat's view lists them in it. */
const ORDER: readonly string[] = Object.keys(CARD_PLAYERS);

@Injectable()
export class CardsTable implements OnModuleInit, OnModuleDestroy {
  private readonly games = new Map<CardGameKey, CardGame>();
  /** What runs when a deal starts (the cards' look: its snapshot). */
  private readonly dealers = new Listeners<[rt: RoomRt]>('room loaded');
  /** Who sits where: seats taken, the players waiting, another number of seats, every seat freed (seating.ts). */
  readonly seating: TableSeating;
  /** The round's lifecycle, the same for every game: a deal, the moves, the robots, the count (rounds.ts). */
  readonly rounds: TableRounds;

  constructor(
    @Inject(ENV) private readonly env: Env,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly members: RoomMembers,
    voice: RoomVoice,
    private readonly discovery: DiscoveryService,
    scores: Scores,
    palmares: Palmares,
    switcher: ActivitySwitch,
  ) {
    this.seating = new TableSeating(this, members, voice);
    this.rounds = new TableRounds(this, { rooms, members, voice, scores, palmares, switcher }, new Logger('Cards'));
  }

  /** The card games join the table once every module is instantiated (each its module, imported once). */
  onModuleInit() {
    const found = discovered(this.discovery, TableGame, isCardGame, 'a CardGame');
    for (const g of found.sort((a, b) => ORDER.indexOf(a.key) - ORDER.indexOf(b.key))) {
      if (this.games.has(g.key)) throw new Error(`Two card games play « ${g.key} ».`);
      this.games.set(g.key, g);
    }
  }

  /** The server stops: no robot, next deal or « Exclure ? » runs any more (the database is closing). */
  onModuleDestroy() {
    for (const rt of this.rooms.all()) this.rounds.stop(rt);
  }

  /** A game of the table (its module imported, else an error). */
  game(key: CardGameKey) {
    const g = this.games.get(key);
    if (!g) throw new Error(`No card game « ${key} » at the table: is its module imported?`);
    return g;
  }
  /** The game of this key, if the table has it (a key read from the saved rules). */
  find(key: string) {
    return [...this.games.values()].find(g => g.key === key);
  }
  /** The game the table plays now. */
  current(rt: RoomRt) {
    return this.game(rt.slots.cards.game);
  }
  /** What a new deal (a new hand at the Hold'em) runs first: the cards' look read again (look.service.ts). */
  onDealing(f: (rt: RoomRt) => Promise<void>) {
    this.dealers.add(f);
  }
  /** A deal starts (rounds.ts, before a game deals: a new round, the next deal of a round): the players waiting for a
   *  seat take the robots' seats freed since — the Coinche's next deal —, then the dealers run. */
  async dealing(rt: RoomRt) {
    await this.seating.seatWaiting(rt);
    await this.dealers.call(rt);
  }

  /** The robots' names of the table's snapshot (the host's set; undefined: Slopesque's): a robot seated takes one. */
  botNames(rt: RoomRt) {
    return rt.slots.cards.look.bots?.names ?? undefined;
  }

  /** Every game of the table, in the protocol's order. */
  all() {
    return [...this.games.values()];
  }

  /** Some of the host's settings changed (a game's seats, the robots' level, a game's own): in memory, then saved in
   *  the room's rules (`cards`), whole. */
  async saveSettings(rt: RoomRt, changed: Partial<TableRt['settings']>) {
    rt.slots.cards.settings = { ...rt.slots.cards.settings, ...changed };
    await this.rooms.saveRules(rt, { cards: rt.slots.cards.settings });
  }
  /** The robots' pause before a move (ROBOT_DELAY_MS): each game's pauses are made of it. */
  get robotDelay() {
    return this.env.ROBOT_DELAY_MS;
  }
  /** The robots' level, whatever the game (the host's, else « moyen »). */
  botLevel(rt: RoomRt): BotLevel {
    return rt.slots.cards.settings.bots;
  }

  /** The table of a room that starts being played: each game's seats as the host chose them (saved), else its default;
   *  the game it plays or last played (kept). */
  init(rt: RoomRt) {
    const defaults = Object.fromEntries([...this.games.values()].map(g => [g.key, g.defaultPlayers])) as Record<
      CardGameKey,
      number
    >;
    // every setting there (the view sends them all), the host's saved choices (open jsonb) over the defaults
    const settings = {
      ...defaults,
      bots: 'moyen',
      dealMode: 'random',
      look: { trumps: null, back: null, bots: null },
      ...Object.assign({}, ...[...this.games.values()].map(g => g.defaultSettings ?? {})),
      ...readSavedCards(rt.room.rules.cards),
    } as TableRt['settings'];
    const game = this.keptGame(rt);
    rt.slots.cards = {
      game,
      settings,
      settled: false,
      seats: [],
      waiting: [],
      paid: {},
      turnSince: 0,
      robot: null,
      late: null,
      look: { trumps: null, back: null, bots: null },
    };
    for (const g of this.games.values()) g.init(rt);
    // its seats at once, robots on all of them: a room loaded while it shows the table (a restart) lets the players
    // sit before the host deals (openspec: fix-seating-order)
    this.seating.set(rt, game, []);
  }
  /** The game of a room's table as it was kept (openspec: update-chat-commands, decision 4): the game of the activity
   *  kept when it is Cartes, else the one the table last played (`cardGame`, open jsonb: an unknown key is ignored),
   *  else the protocol's first (CARD_GAMES). */
  private keptGame(rt: RoomRt): CardGameKey {
    const a = activityOf(rt),
      last = readSavedGame(rt.room.rules.cardGame);
    if (a.activity === 'cards' && this.find(a.cardGame)) return a.cardGame;
    return (last ? this.find(last)?.key : undefined) ?? CARD_GAMES[0].key;
  }
  /** What each game takes back from the database, right after init. */
  async restore(rt: RoomRt) {
    for (const g of this.games.values()) await g.restore?.(rt);
  }

  /** Every game's round dropped. */
  clear(rt: RoomRt) {
    for (const g of this.games.values()) g.clear(rt);
  }
  inRound(rt: RoomRt) {
    return this.current(rt).inRound(rt);
  }
  /** A round is on the table (being played, or its results shown): the look stays the deal's, a player finding no
   *  robot's seat waits for the next deal. */
  dealt(rt: RoomRt) {
    return this.current(rt).state(rt) !== null;
  }
  turnOf(rt: RoomRt) {
    return this.current(rt).turn(rt);
  }
  /** « Distribuer »: a round of `key` (rounds.ts). */
  deal(rt: RoomRt, key: CardGameKey) {
    return this.rounds.deal(rt, key);
  }
  /** cards:play or cards:pass in the game played now. */
  move(rt: RoomRt, me: string, move: CardMove) {
    const g = this.current(rt);
    return this.rounds.play(rt, me, g, seat => g.cardMove(rt, seat, move));
  }
  /** A player's move in a game, by its own intent (`move`: built for his seat). */
  play<M>(rt: RoomRt, me: string, g: CardGame<M>, move: (seat: string) => M) {
    return this.rounds.play(rt, me, g, move);
  }
  /** After a step (a move, a change of seats, the host's), in the game played now: the clock of the turn goes on while
   *  it is still `before`'s; then the count, the robots, the next deal (rounds.ts). */
  after(rt: RoomRt, before: string | null = null, pause = 1) {
    return this.rounds.after(rt, before, pause);
  }

  /** What a player sees: the seats, his own hand (the others' as backs), the last round's points, the late seat. */
  view(rt: RoomRt, me: string): CardsView {
    const c = rt.slots.cards,
      mine = Table.seatOfUser(c.seats, me)?.id ?? null;
    // each game's view fills its own round (null: none) and its own fields (the Coinche's `next`), the CardGame's
    // contract: together, the whole CardsView
    const games = Object.assign({}, ...[...this.games.values()].map(g => g.view(rt, mine))) as Partial<CardsView>;
    return {
      game: c.game,
      playerCount: c.seats.length,
      settings: c.settings,
      seats: c.seats,
      waiting: c.waiting,
      ...games,
      paid: c.paid,
      turnSince: c.turnSince,
      playing: this.inRound(rt),
      late: this.lateSeat(rt),
      look: c.look,
    } as CardsView;
  }
  async emit(rt: RoomRt) {
    await this.events.emitEach(rt, me => ({ type: 'cards', cards: this.view(rt, me) }));
  }

  /** The name at a seat: its player's (or the player whose points it plays for), else its robot's. */
  async seatName(rt: RoomRt, seat: string) {
    const s = rt.slots.cards.seats.find(x => x.id === seat),
      uid = s ? (s.player ?? s.scorer) : null;
    if (!uid) return s?.bot ?? '?';
    return this.members.nameOf(rt, uid);
  }

  /** The player whose turn has lasted 30 s or more (a player, not a robot): /kick may propose to make him leave. */
  lateSeat(rt: RoomRt) {
    const c = rt.slots.cards,
      turn = this.turnOf(rt),
      s = turn !== null ? c.seats.find(x => x.id === turn) : null;
    if (!s?.player || Date.now() - c.turnSince < KICK_AFTER_MS) return null;
    return { seat: s.id, player: s.player, seconds: Math.floor((Date.now() - c.turnSince) / 1000) };
  }
}
