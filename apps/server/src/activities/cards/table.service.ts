// The card table every card game plays on: its seats, the round's game, what each player sees of it, whose turn has
// lasted too long. The games depend on it; it knows them only as CardGames, found by Nest's discovery (@TableGame()):
// it names none.
import { Inject, Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { DiscoveryService } from '@nestjs/core';
import { KICK_AFTER_MS, Table } from '@slopesque/engines';
import { CARD_GAMES, CARD_PLAYERS, type BotLevel, type CardGameKey, type CardsView } from '@slopesque/shared';
import { ENV, type Env } from '../../config/config.module.js';
import { discovered } from '../../discovered.js';
import { RoomEvents } from '../../rooms/room-events.js';
import { RoomRegistry } from '../../rooms/room-registry.js';
import { RoomMembers } from '../../rooms/room-members.service.js';
import type { RoomRt } from '../../rooms/room-rt.js';
import { RoomVoice } from '../../rooms/room-voice.service.js';
import { activityOf } from '../../rooms/room-rules.js';
import { SEATS_FREED, TableGame, type CardGame, type TableRt } from './table.js';
import { TableTimers } from './timers.js';

const isCardGame = (x: unknown): x is CardGame =>
  typeof x === 'object' && x !== null && 'key' in x && 'deal' in x && 'view' in x;
/** The protocol's order of the games (CARD_PLAYERS): each seat's view lists them in it. */
const ORDER: readonly string[] = Object.keys(CARD_PLAYERS);

@Injectable()
export class CardsTable implements OnModuleInit, OnModuleDestroy {
  private readonly games = new Map<CardGameKey, CardGame>();
  private readonly log = new Logger('Cards');
  /** The table's timers: each step run so that it never fails out of its timer. */
  private readonly timers = new TableTimers(this, this.log);
  /** What runs when a deal starts (the cards' look: its snapshot). */
  private readonly dealers: ((rt: RoomRt) => Promise<void>)[] = [];

  constructor(
    @Inject(ENV) readonly env: Env,
    private readonly rooms: RoomRegistry,
    private readonly events: RoomEvents,
    private readonly members: RoomMembers,
    private readonly voice: RoomVoice,
    private readonly discovery: DiscoveryService,
  ) {}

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
    for (const rt of this.rooms.all()) this.stop(rt);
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
    this.dealers.push(f);
  }
  /** A deal starts: each game calls it before dealing. */
  async dealing(rt: RoomRt) {
    for (const f of this.dealers) await f(rt);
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
    await this.rooms.saveRules(rt, 'cards', rt.slots.cards.settings);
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
      ...((rt.room.rules.cards as object | undefined) ?? {}),
    } as TableRt['settings'];
    const game = this.keptGame(rt);
    rt.slots.cards = {
      game,
      players: defaults[game],
      settings,
      settled: false,
      seats: [],
      paid: {},
      turnSince: 0,
      robot: null,
      late: null,
      look: { trumps: null, back: null, bots: null },
    };
    for (const g of this.games.values()) g.init(rt);
    // its seats at once, robots on all of them: a room loaded while it shows the table (a restart) lets the players
    // sit before the host deals (openspec: fix-seating-order)
    this.set(rt, game, []);
  }
  /** The game of a room's table as it was kept (openspec: update-chat-commands, decision 4): the game of the activity
   *  kept when it is Cartes, else the one the table last played (`cardGame`, open jsonb: an unknown key is ignored),
   *  else the protocol's first (CARD_GAMES). */
  private keptGame(rt: RoomRt): CardGameKey {
    const a = activityOf(rt),
      last = rt.room.rules.cardGame;
    if (a.activity === 'cards' && this.find(a.cardGame)) return a.cardGame;
    return (typeof last === 'string' ? this.find(last)?.key : undefined) ?? CARD_GAMES[0].key;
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
  turnOf(rt: RoomRt) {
    return this.current(rt).turn(rt);
  }
  /** After a move or a change of seats, in the game played now. */
  after(rt: RoomRt, before: string | null = null) {
    return this.current(rt).after(rt, before);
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
      players: c.players,
      settings: c.settings,
      seats: c.seats,
      ...games,
      paid: c.paid,
      turnSince: c.turnSince,
      round: this.inRound(rt),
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
      uid = s ? (s.user ?? s.credit) : null;
    if (!uid) return s?.bot ?? '?';
    return this.members.nameOf(rt, uid);
  }

  /** The player whose turn has lasted 30 s or more (a player, not a robot): /kick may propose to make him leave. */
  lateSeat(rt: RoomRt) {
    const c = rt.slots.cards,
      turn = this.turnOf(rt),
      s = turn !== null ? c.seats.find(x => x.id === turn) : null;
    if (!s?.user || Date.now() - c.turnSince < KICK_AFTER_MS) return null;
    return { seat: s.id, user: s.user, secs: Math.floor((Date.now() - c.turnSince) / 1000) };
  }

  /** The players seated at the table now. */
  seated(rt: RoomRt) {
    return rt.slots.cards.seats.flatMap(s => (s.user ? [s.user] : []));
  }
  /** Why the host may not give `game` `players` seats now, or null (openspec: fix-seating-order, « Prendre une
   *  place »): never fewer seats than players seated at its table — only robots lose a seat. */
  tooFew(rt: RoomRt, game: CardGameKey, players: number) {
    const n = rt.slots.cards.game === game ? this.seated(rt).length : 0;
    return players < n ? `${n} joueurs sont assis : pas moins de ${n} places.` : null;
  }

  /** The table of a card game, before its first deal (or another number of seats), set anew (openspec:
   *  fix-seating-order, « Prendre une place »): another game frees every seat (free); the same game with another
   *  number of seats keeps the players seated, in their order from seat 1 — never fewer seats than them: players who
   *  sat down since the host chose fewer keep the table large enough (his setting follows, said). */
  async prepare(rt: RoomRt, game: CardGameKey) {
    const c = rt.slots.cards;
    if (c.game !== game) return void (await this.free(rt, game, SEATS_FREED.game));
    if (this.inRound(rt)) return;
    const seated = this.seated(rt),
      n = Table.seatsFor(CARD_PLAYERS[game], seated.length, c.settings[game]);
    if (n !== c.settings[game]) {
      await this.saveSettings(rt, { [game]: n });
      await this.voice.say(rt, `La table garde ${n} places : ${seated.length} joueurs y sont assis.`);
    }
    if (c.seats.length !== n) this.set(rt, game, seated);
  }
  /** Every seat freed (an activity change, another game: openspec fix-seating-order): a new table of `game`, robots
   *  only, remembering no player; who sat there is no longer a player (the switch clears them all; another game dealt
   *  from elsewhere does it here), said when someone did: how many lost their seat. */
  async free(rt: RoomRt, game: CardGameKey, line: string) {
    const lost = this.seated(rt);
    this.set(rt, game, []);
    for (const u of lost) await this.members.setPlaying(rt, u, false);
    if (lost.length) await this.voice.say(rt, line, true);
    return lost.length;
  }
  /** The table set anew with `players` seated in their order (a new table remembers no seat held or freed). */
  private set(rt: RoomRt, game: CardGameKey, players: string[]) {
    const c = rt.slots.cards,
      n = c.settings[game];
    c.seats = Table.seatTable(players, n, this.botNames(rt));
    c.game = game;
    c.players = n;
    this.clear(rt);
    c.paid = {};
  }

  /** A step of the round: the clock of the turn starts again when the turn moves; the timers of the step before go. */
  restart(rt: RoomRt, turn: string | null, before: string | null) {
    const c = rt.slots.cards;
    if (turn !== before) c.turnSince = Date.now();
    if (c.robot) {
      clearTimeout(c.robot);
      c.robot = null;
    }
    if (c.late) {
      clearTimeout(c.late);
      c.late = null;
    }
  }

  /** The room is no longer played here (the server stops): its table's timers go. */
  stop(rt: RoomRt) {
    const c = rt.slots.cards as TableRt | undefined;
    if (c?.robot) clearTimeout(c.robot);
    if (c?.late) clearTimeout(c.late);
    if (c) c.robot = c.late = null;
  }

  /** The table's next step (a robot's move, the next hand or deal) after `ms`, in place of the step before (restart
   *  clears it): run while the room is played and the game is still the table's; a step that fails is logged and the
   *  table looks again at whose turn it is (TableTimers) — it never fails out of its timer. */
  schedule(rt: RoomRt, game: CardGameKey, what: string, step: () => Promise<void>, ms: number) {
    this.timers.schedule(rt, game, what, step, ms);
  }
  /** Still the room being played (not deleted by the console since). */
  isLive(rt: RoomRt) {
    return this.rooms.isLive(rt);
  }

  /** A player's turn: at 30 s, the « Exclure ? » button appears on his seat (a failed event logged, never thrown). */
  waitFor(rt: RoomRt) {
    rt.slots.cards.late = setTimeout(
      () => void this.emit(rt).catch((e: unknown) => this.timers.report(rt, rt.slots.cards.game, 'the late seat', e)),
      KICK_AFTER_MS + 200,
    );
  }

  /** A new round: each seat's points go to whoever sits there now. */
  credit(rt: RoomRt) {
    rt.slots.cards.seats = rt.slots.cards.seats.map(s => ({ ...s, credit: s.user }));
  }
}
