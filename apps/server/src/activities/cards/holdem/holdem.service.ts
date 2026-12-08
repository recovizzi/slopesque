// The Texas Hold'em (openspec: define-game-concept, Texas Hold'em): a game of hands until one seat has every chip, the
// blinds going up at the host's pace, each place's points to the seat's last player; robots on the free seats. Its
// rules at each step of the game, which the table runs (rounds.ts). The server waits for the tables' animations (web:
// features/cards/holdem/holdem-anim.tsx; durations in shared/pacing.ts) before the robots go on.
import { Injectable } from '@nestjs/common';
import { Holdem, HoldemAI } from '@slopesque/engines';
import { CARD_GAME_NAMES, type HoldemRules } from '@slopesque/shared';
import { HOLDEM_STREET_MS, holdemDealMs, holdemShowdownMs, robotPace } from '@slopesque/shared/pacing';
import { UserError } from '../../../errors.js';
import { requireHost } from '../../../rooms/room-rules.js';
import { RoomVoice } from '../../../rooms/room-voice.service.js';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { TableGame, type CardGame, type Count } from '../table.js';
import { CardsTable } from '../table.service.js';

/** The game; the last hand said (its eliminated players); the step the tables were last shown (their animations). */
interface HoldemRt {
  game: Holdem.Holdem | null;
  handDone: number;
  shownAt: { hand: number; street: string };
}
declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    holdem: HoldemRt;
  }
}

@TableGame()
@Injectable()
export class HoldemGame implements CardGame<Holdem.Move> {
  readonly key = 'holdem';
  readonly name = CARD_GAME_NAMES.holdem;
  readonly round = "la partie de Texas Hold'em";
  readonly nextRound = 'la partie suivante';
  readonly busy = 'Une partie est en cours.';
  readonly seatsRule = "Le Texas Hold'em se joue de 2 à 8.";
  readonly defaultPlayers = 6;
  readonly defaultSettings = { holdemRules: Holdem.DEFAULT_SETTINGS };
  /** A game of elimination: a player enters it only on a seat still in it that a robot plays, never waits. */
  readonly noWaiting = true;

  constructor(
    private readonly table: CardsTable,
    private readonly voice: RoomVoice,
  ) {}

  init(rt: RoomRt) {
    rt.slots.holdem = { game: null, handDone: 0, shownAt: { hand: 0, street: '' } };
  }
  clear(rt: RoomRt) {
    rt.slots.holdem.game = null;
  }
  state(rt: RoomRt) {
    return rt.slots.holdem.game;
  }
  inRound(rt: RoomRt) {
    const g = rt.slots.holdem.game;
    return !!g && !g.over;
  }
  turn(rt: RoomRt) {
    return rt.slots.holdem.game?.turn ?? null;
  }
  view(rt: RoomRt, seat: string | null) {
    const g = rt.slots.holdem.game;
    return { holdem: g ? Holdem.holdemView(g, seat) : null };
  }
  out(rt: RoomRt) {
    const g = rt.slots.holdem.game;
    return g && !g.over ? g.out : null;
  }

  /** The host's rules (its own setting, holdemRules; a rule missing from the saved ones: the engines' default). */
  private rules(rt: RoomRt): HoldemRules {
    return { ...Holdem.DEFAULT_SETTINGS, ...rt.slots.cards.settings.holdemRules };
  }

  /** A new game: the seats taken, robots on the others, the same chips for all. */
  async start(rt: RoomRt) {
    const h = rt.slots.holdem,
      rules = this.rules(rt);
    h.handDone = 0;
    h.shownAt = { hand: 0, street: '' };
    const g = (h.game = Holdem.newGame(
      rt.slots.cards.seats.map(s => s.id),
      rules,
    ));
    const names = [];
    for (const s of g.seats) names.push(await this.table.seatName(rt, s));
    const blinds = rules.every ? `, qui montent toutes les ${rules.every} mains` : '';
    return [
      `Texas Hold'em à ${rt.slots.cards.seats.length} : ${names.join(', ')} ; ${rules.stack} jetons chacun, blindes 10 / 20${blinds}.`,
    ];
  }

  /** The next hand (the blinds going up, said); when no seat still in belongs to a player (the players are out, or
   *  left before playing), the game ends instead: the robots' order gives nobody points. */
  nextDeal(rt: RoomRt) {
    const c = rt.slots.cards,
      g = rt.slots.holdem.game!;
    if (!Holdem.alive(g).some(s => c.seats.find(x => x.id === s)?.scorer)) {
      Holdem.finish(g);
      return null;
    }
    return () => (Holdem.dealHand(g) && g.levelUp ? [`Les blindes montent : ${g.sb} / ${g.bb}.`] : []);
  }

  play(rt: RoomRt, seat: string, move: Holdem.Move) {
    return Holdem.act(rt.slots.holdem.game!, seat, move) ? async () => 1 : null;
  }
  refused(rt: RoomRt, seat: string, move: Holdem.Move) {
    const o = Holdem.options(rt.slots.holdem.game!, seat);
    return move.act === 'raise' && o?.raise
      ? `Relance de ${o.raise.min} à ${o.raise.max}, par multiples de 5 (au moins la dernière relance).`
      : move.act === 'raise'
        ? 'Tu ne peux plus relancer : suis ou couche-toi.'
        : 'Coup impossible.';
  }
  cardMove(): Holdem.Move {
    throw new UserError("Au Hold'em, utilise les boutons de mise.");
  }
  /** A player's move (holdem:act: fold, check, call, raise to, all-in), checked by the rules. */
  async act(rt: RoomRt, me: string, move: Holdem.Move) {
    await this.table.play(rt, me, this, () => move);
  }
  /** Its seat's view, the host's level. */
  decide(rt: RoomRt, seat: string) {
    return HoldemAI.decide(Holdem.holdemView(rt.slots.holdem.game!, seat), seat, this.table.botLevel(rt));
  }
  firstLegal(rt: RoomRt, seat: string) {
    return Holdem.firstLegal(rt.slots.holdem.game!, seat);
  }

  /** The tables show each step (the same durations: pacing.ts) — the deal, a new card on the board, the showdown —
   *  before the robots go on: the hand shown a moment, then the next one; else the seat whose turn it is. */
  next(rt: RoomRt) {
    const h = rt.slots.holdem,
      g = h.game!,
      delay = this.table.robotDelay,
      pace = robotPace(delay),
      newHand = g.hand !== h.shownAt.hand,
      newCards = !newHand && g.street !== h.shownAt.street;
    const dealMs = newHand ? holdemDealMs(g.inHand.length, g.levelUp) : 0;
    const cardsMs = newCards ? HOLDEM_STREET_MS : 0;
    h.shownAt = { hand: g.hand, street: g.street };
    if (!g.over && g.street === 'showdown') {
      const r = g.result;
      const shown = holdemShowdownMs(
        r && { uncontested: r.uncontested, awards: r.awards.length, out: r.out.length },
        g.revealed,
      );
      return { deal: 'next' as const, what: 'the next hand', ms: pace * shown };
    }
    return g.turn ? { turn: g.turn, ms: delay + pace * (dealMs + cardsMs) } : null;
  }

  /** A hand's end: its players out, said once. */
  async progress(rt: RoomRt) {
    const h = rt.slots.holdem,
      g = h.game!;
    if (g.street !== 'showdown' || !g.result || h.handDone === g.hand) return;
    h.handDone = g.hand;
    for (const s of g.result.out)
      await this.voice.say(
        rt,
        `${await this.table.seatName(rt, s)} est éliminé${g.places[s]! > 1 ? ` : ${g.places[s]}e place` : ''}.`,
      );
  }

  /** The game's end: each place's points to the seat's last player, in the order of the places. */
  count(rt: RoomRt): Count | null {
    const g = rt.slots.holdem.game!;
    if (!g.over) return null;
    const n = g.seats.length,
      order = [...g.seats].sort((a, b) => g.places[a]! - g.places[b]!),
      pts = (seat: string) => Holdem.placePoints(g.places[seat]!, n);
    return {
      rows: order.map(seat => {
        const place = g.places[seat]!;
        return { seat, pts: pts(seat), record: { won: place === 1, place, playerCount: n, points: pts(seat) } };
      }),
      lines: async () => {
        const parts = [];
        for (const sid of order) {
          const uid = rt.slots.cards.seats.find(s => s.id === sid)?.scorer ?? null;
          parts.push(
            `${g.places[sid]}. ${await this.table.seatName(rt, sid)}${uid && pts(sid) ? ` +${pts(sid)}` : ''}`,
          );
        }
        return [`Fin de la partie de Texas Hold'em (${g.hand} main${g.hand > 1 ? 's' : ''}) : ${parts.join(', ')}.`];
      },
    };
  }

  /** The host's game: starting chips, the blinds' pace (from the next game). */
  async setRules(rt: RoomRt, me: string, v: Partial<HoldemRules>) {
    requireHost(rt, me);
    const rules = { ...this.rules(rt), ...Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined)) };
    await this.table.saveSettings(rt, { holdemRules: rules });
    const later = this.table.inRound(rt) && rt.slots.cards.game === 'holdem' ? ', à partir de la partie suivante' : '';
    const blinds = rules.every ? `qui montent toutes les ${rules.every} mains` : 'fixes';
    await this.voice.say(rt, `Texas Hold'em : ${rules.stack} jetons au départ, blindes ${blinds}${later}.`);
    await this.table.emit(rt);
  }

  /** The host ends the game: the seats still in are placed by their chips. */
  async end(rt: RoomRt, me: string) {
    const g = rt.slots.holdem.game;
    requireHost(rt, me);
    if (!g || g.over || rt.slots.cards.game !== 'holdem') throw new UserError("Aucune partie de Hold'em en cours.");
    Holdem.finish(g);
    await this.voice.say(rt, "L'hôte termine la partie : les joueurs encore en jeu sont classés selon leurs jetons.");
    await this.table.after(rt);
  }
}
