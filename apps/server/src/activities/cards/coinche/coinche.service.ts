// The Coinche (openspec: define-game-concept, Coinche): two teams facing each other (seats 1 & 3, 2 & 4), the bidding
// (coinche, surcoinche), the tricks and the belote, each team's points to its seats' last players, a game in 1 000
// points or the host's target; after a deal's count, the next one when every seated player is ready. Its rules at each
// step of the game, which the table runs (rounds.ts).
import { Injectable } from '@nestjs/common';
import { Coinche, CoincheAI, Table } from '@slopesque/engines';
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { coinchePause, robotPace } from '@slopesque/shared/pacing';
import { UserError } from '../../../errors.js';
import { requireHost } from '../../../rooms/room-rules.js';
import { RoomVoice } from '../../../rooms/room-voice.service.js';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { TableGame, type CardGame, type CardMove, type Count } from '../table.js';
import { CardsTable } from '../table.service.js';

/** The game; after a deal's count, when the next one comes (at `at`, or when every seated player is ready). */
interface CoincheRt {
  game: Coinche.Coinche | null;
  next: { at: number; ready: string[] } | null;
}
declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    coinche: CoincheRt;
  }
}

type Act = { say: Coinche.Say } | { play: Coinche.CCard };

@TableGame()
@Injectable()
export class CoincheGame implements CardGame<Act> {
  readonly key = 'coinche';
  readonly name = CARD_GAME_NAMES.coinche;
  readonly round = 'la partie de Coinche';
  readonly nextRound = 'la donne suivante';
  readonly busy = 'Une partie est en cours.';
  readonly seatsRule = 'La Coinche se joue à 4 (deux équipes de deux).';
  readonly defaultPlayers = 4;
  readonly defaultSettings = { coincheTarget: Coinche.TARGETS[0] };
  readonly classicDeal = true;
  readonly countsEachDeal = true;

  constructor(
    private readonly table: CardsTable,
    private readonly voice: RoomVoice,
  ) {}

  init(rt: RoomRt) {
    rt.slots.coinche = { game: null, next: null };
  }
  clear(rt: RoomRt) {
    rt.slots.coinche.game = null;
  }
  state(rt: RoomRt) {
    return rt.slots.coinche.game;
  }
  inRound(rt: RoomRt) {
    return !!rt.slots.coinche.game && !rt.slots.coinche.game.over;
  }
  turn(rt: RoomRt) {
    return rt.slots.coinche.game?.turn ?? null;
  }
  view(rt: RoomRt, seat: string | null) {
    const k = rt.slots.coinche;
    return {
      coinche: k.game ? Coinche.coincheView(k.game, seat) : null,
      next: rt.slots.cards.game === 'coinche' ? k.next : null,
    };
  }

  /** The host's target (its own setting, coincheTarget; default 1 000). */
  private target(rt: RoomRt) {
    return rt.slots.cards.settings.coincheTarget;
  }

  /** A new game: teams facing each other (seats 1 & 3, 2 & 4; robots on the free seats). */
  async start(rt: RoomRt) {
    const k = rt.slots.coinche;
    k.next = null;
    const g = (k.game = Coinche.newGame(
      rt.slots.cards.seats.map(s => s.id),
      this.target(rt),
    ));
    const n = await Promise.all(g.seats.map(s => this.table.seatName(rt, s)));
    return [`Coinche en ${g.target} points : ${n[0]} et ${n[2]} contre ${n[1]} et ${n[3]}.`];
  }

  /** The next deal (the dealer moves on, the host's way of dealing). */
  nextDeal(rt: RoomRt) {
    const k = rt.slots.coinche,
      g = k.game!;
    return () => {
      Coinche.dealHand(g, true, rt.slots.cards.settings.dealMode);
      k.next = null;
      return [];
    };
  }

  /** A word or a card: then said in the chat (a coinche, the contract); the tables show it before the robots go on
   *  (the contract, a coinche, the trick taken, the belote). */
  play(rt: RoomRt, seat: string, act: Act) {
    const g = rt.slots.coinche.game!,
      was = { phase: g.phase, belote: g.belote.said };
    if (!('say' in act ? Coinche.bid(g, seat, act.say) : !!act.play && Coinche.play(g, seat, act.play))) return null;
    return async () => {
      const name = (id: string) => this.table.seatName(rt, id),
        contract = was.phase === 'bid' && g.phase === 'play';
      if ('say' in act && act.say.kind === 'coinche') await this.voice.say(rt, `${await name(seat)} coinche !`);
      if ('say' in act && act.say.kind === 'surcoinche') await this.voice.say(rt, `${await name(seat)} surcoinche !`);
      if (contract)
        await this.voice.say(rt, `Contrat : ${await name(g.contract!.by)}, ${Coinche.contractName(g.contract!)}.`);
      return coinchePause({
        contract,
        coinche: 'say' in act && act.say.kind === 'coinche',
        trickTaken: 'play' in act && !g.trick.length,
        belote: g.belote.said !== was.belote,
      });
    };
  }
  refused(_rt: RoomRt, _seat: string, act: Act) {
    return 'say' in act
      ? "Annonce impossible : plus haut que le contrat, une couleur d'atout ; coinche seulement sur l'annonce d'un adversaire."
      : "Carte impossible : fournis la couleur ; à l'atout, monte ; sinon coupe (et surcoupe, ou pisse), " +
          'sauf si ton partenaire est maître.';
  }
  /** cards:play: a card of my hand (the first asked); a pass is a word of the bidding (coinche:bid). */
  cardMove(rt: RoomRt, seat: string, move: CardMove): Act {
    if ('pass' in move) throw new UserError('À la Coinche, on ne passe pas un pli : joue une carte.');
    return this.card(rt, seat, move.play[0]!);
  }
  /** A player's word in the bidding (coinche:bid), or his card (cards:play). */
  async act(rt: RoomRt, me: string, act: { say: Coinche.Say } | { play: string }) {
    await this.table.play(rt, me, this, seat => ('say' in act ? act : this.card(rt, seat, act.play)));
  }
  private card(rt: RoomRt, seat: string, id: string): Act {
    return { play: rt.slots.coinche.game!.hands[seat]!.find(x => x.id === id)! };
  }
  /** Its seat's view, the host's level. */
  decide(rt: RoomRt, seat: string): Act {
    const d = CoincheAI.decide(Coinche.coincheView(rt.slots.coinche.game!, seat), seat, this.table.botLevel(rt));
    return 'say' in d ? d : this.card(rt, seat, d.play.id);
  }
  firstLegal(rt: RoomRt, seat: string) {
    return Coinche.firstLegal(rt.slots.coinche.game!, seat);
  }

  /** After a deal's count, the next deal when every seated player is ready (« Continuer »), or after a minute (robots
   *  alone: a moment; everyone passed: a shorter one); else the seat whose turn it is. */
  next(rt: RoomRt, pause: number) {
    const c = rt.slots.cards,
      k = rt.slots.coinche,
      g = k.game!,
      delay = this.table.robotDelay;
    if (g.phase !== 'done') return g.turn ? { turn: g.turn, ms: delay * pause } : null;
    if (g.over) return null;
    if (!k.next) {
      const people = c.seats.some(s => s.player);
      k.next = { at: Date.now() + robotPace(delay) * (!g.result ? 2500 : people ? 60_000 : 7000), ready: [] };
    }
    const seated = c.seats.filter(s => s.player).map(s => s.player!),
      next = k.next;
    if (g.result && seated.length && seated.every(u => next.ready.includes(u))) next.at = Math.min(next.at, Date.now());
    return { deal: 'next' as const, what: 'the next deal', ms: Math.max(0, next.at - Date.now()) };
  }

  /** A deal's end: each team's points to its seats' last players, the score; the game's end (everyone passed:
   *  noted, nothing counted). */
  count(rt: RoomRt): Count | null {
    const g = rt.slots.coinche.game!,
      r = g.result;
    if (g.phase !== 'done') return null;
    const end = async () => {
      if (!g.over) return [];
      const w = await Promise.all(
        g.seats.filter(s => Coinche.team(g, s) === g.winner).map(s => this.table.seatName(rt, s)),
      );
      return [`Fin de la partie : ${w.join(' et ')} gagnent ${Math.max(...g.scores)} à ${Math.min(...g.scores)}.`];
    };
    if (!r) {
      Coinche.passedOut(g);
      return { rows: [], lines: end };
    }
    return {
      rows: g.seats.map(seat => {
        const t = Coinche.team(g, seat),
          pts = r.score[t];
        return {
          seat,
          pts,
          record: { won: t === r.attack ? r.made : !r.made, points: pts, taker: seat === r.contract.by },
        };
      }),
      lines: async () => {
        const team = await Promise.all(
          g.seats.filter(s => Coinche.team(g, s) === r.attack).map(s => this.table.seatName(rt, s)),
        );
        return [
          `Donne ${g.deal} : ${team.join(' et ')} ${r.made ? 'remplissent' : 'chutent'} ${Coinche.contractName(r.contract)} ` +
            `(${r.points[r.attack]}${r.belote === r.attack ? ' + belote' : ''}). Score : ${g.scores[0]} – ${g.scores[1]}.`,
          ...(await end()),
        ];
      },
    };
  }

  /** « Continuer » after a deal's count: the next deal once every seated player clicked it. */
  async ready(rt: RoomRt, me: string) {
    const c = rt.slots.cards,
      k = rt.slots.coinche;
    if (c.game !== 'coinche' || !k.game || k.game.phase !== 'done' || k.game.over || !k.next) {
      throw new UserError("Il n'y a pas de donne à suivre.");
    }
    if (!Table.seatOfUser(c.seats, me)) throw new UserError("Tu n'es pas à la table.");
    if (!k.next.ready.includes(me)) k.next.ready.push(me);
    await this.table.after(rt, k.game.turn);
  }

  /** The host's target (from the next game). */
  async setTarget(rt: RoomRt, me: string, target: number) {
    requireHost(rt, me);
    await this.table.saveSettings(rt, { coincheTarget: target });
    const later = this.table.inRound(rt) && rt.slots.cards.game === 'coinche' ? ', à partir de la partie suivante' : '';
    await this.voice.say(rt, `Coinche : partie en ${target} points${later}.`);
    await this.table.emit(rt);
  }
}
