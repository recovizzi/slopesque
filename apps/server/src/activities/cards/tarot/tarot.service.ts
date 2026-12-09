// The Tarot at 4 or 5 (openspec: define-game-concept, Tarot): the bidding, the call of a King at 5, the dog and the
// écart, the poignées and the chelem, the tricks, each mark to the seat's last player; robots on the free seats. Its
// rules at each step of the deal, which the table runs (rounds.ts).
import { Injectable } from '@nestjs/common';
import { Table, Tarot, TarotAI } from '@slopesque/engines';
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { tarotPause } from '@slopesque/shared/pacing';
import { UserError } from '../../../errors.js';
import { RoomVoice } from '../../../rooms/room-voice.service.js';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { TableGame, type CardGame, type CardMove, type Count } from '../table.js';
import { CardsTable } from '../table.service.js';
import { refused, step } from './moves.js';
import { TarotOptions } from './options.service.js';

declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    tarot: Tarot.Tarot | null;
  }
}

@TableGame()
@Injectable()
export class TarotGame implements CardGame<Tarot.Move> {
  readonly key = 'tarot';
  readonly name = CARD_GAME_NAMES.tarot;
  readonly round = 'la donne de Tarot';
  readonly nextRound = 'la donne suivante';
  readonly busy = 'Une donne est en cours.';
  readonly seatsRule = 'Le Tarot se joue à 4 ou à 5.';
  readonly defaultPlayers = 4;
  readonly classicDeal = true;

  constructor(
    private readonly table: CardsTable,
    private readonly voice: RoomVoice,
    private readonly options: TarotOptions,
  ) {}

  init(rt: RoomRt) {
    rt.slots.tarot = null;
    this.options.init(rt);
  }
  clear(rt: RoomRt) {
    rt.slots.tarot = null;
  }
  state(rt: RoomRt) {
    return rt.slots.tarot;
  }
  inRound(rt: RoomRt) {
    return !!rt.slots.tarot && rt.slots.tarot.phase !== 'done';
  }
  /** The bidder, or the taker (his call, his écart), or the player. */
  turn(rt: RoomRt) {
    return rt.slots.tarot?.turn ?? null;
  }
  /** The deal as this seat sees it, and the Tarot's options (shown whatever the game: the settings show them). */
  view(rt: RoomRt, seat: string | null) {
    const t = rt.slots.tarot;
    return { tarot: t ? Tarot.tarotView(t, seat) : null, ...this.options.view(rt) };
  }

  /** A new deal at the host's 4 or 5: the same seats while the number holds (the first to speak moves on). */
  async start(rt: RoomRt) {
    const c = rt.slots.cards,
      n = c.seats.length;
    const t = (rt.slots.tarot = Tarot.deal(
      c.seats.map(s => s.id),
      rt.slots.tarot,
      c.settings.dealMode,
    ));
    const names = [];
    for (const s of t.seats) names.push(await this.table.seatName(rt, s));
    return [`Tarot à ${n}, donne ${t.deal} : ${names.join(', ')}.`];
  }

  /** A bid, a call, an écart or a card: then said in the chat (the take, the call, a chelem, the partner); the tables
   *  show it before the robots go on (the take, the called card, the trick taken). */
  play(rt: RoomRt, seat: string, act: Tarot.Move) {
    const t = rt.slots.tarot!,
      before = t.phase,
      revealed = t.revealed;
    if (!step(t, seat, act)) return null;
    return async () => {
      const name = (id: string) => this.table.seatName(rt, id);
      if (before === 'bid' && t.phase !== 'bid')
        await this.voice.say(rt, t.taker ? `${await name(t.taker)} prend : ${Tarot.BIDS[t.bid!].name}.` : t.note);
      if ('call' in act && t.called)
        await this.voice.say(rt, `${await name(seat)} appelle ${Tarot.cardName(t.called)}.`);
      if (
        before !== 'play' &&
        t.phase === 'play' &&
        t.taker &&
        !rt.slots.cards.seats.find(s => s.id === t.taker)?.player &&
        TarotAI.aiChelem(Tarot.tarotView(t, t.taker), t.taker, this.table.botLevel(rt)) &&
        Tarot.announceChelem(t, t.taker)
      ) {
        await this.voice.say(rt, `${await name(t.taker)} annonce un chelem : tous les plis !`);
      }
      if (!revealed && t.revealed && t.partner) {
        const partner = await name(t.partner),
          side = t.partner === t.taker ? 'seul contre 4' : `partenaire de ${await name(t.taker!)}`;
        await this.voice.say(rt, `${partner} joue ${Tarot.cardName(t.called!)} : ${side}.`);
      }
      return tarotPause({
        took: before === 'bid' && !!t.taker,
        called: 'call' in act,
        trickTaken: 'play' in act && !t.trick.length,
      });
    };
  }
  refused(rt: RoomRt, _seat: string, act: Tarot.Move) {
    return refused(rt.slots.tarot!, act);
  }
  /** cards:play: a card of my hand (the first asked); the Tarot has no pass of a trick. */
  cardMove(rt: RoomRt, seat: string, move: CardMove): Tarot.Move {
    if ('pass' in move) throw new UserError('Au Tarot, on ne passe pas : joue une carte.');
    return this.move(rt, seat, { play: move.play[0]! });
  }
  /** A player's bid, call, écart or card (tarot:bid, tarot:call, tarot:discard; cards:play), checked by the rules. */
  async act(
    rt: RoomRt,
    me: string,
    act: { bid: Tarot.Bid } | { call: string } | { discard: string[] } | { play: string },
  ) {
    await this.table.play(rt, me, this, seat => this.move(rt, seat, act));
  }
  /** The move with the cards of this seat's hand. */
  private move(
    rt: RoomRt,
    seat: string,
    act: { bid: Tarot.Bid } | { call: string } | { discard: string[] } | { play: string },
  ): Tarot.Move {
    const hand = rt.slots.tarot!.hands[seat] ?? [];
    return 'bid' in act || 'call' in act
      ? act
      : 'discard' in act
        ? { discard: hand.filter(x => act.discard.includes(x.id)) }
        : { play: hand.find(x => x.id === act.play)! };
  }

  /** Its seat's view, the host's level; a poignée it shows is said before its first card. */
  async decide(rt: RoomRt, seat: string): Promise<Tarot.Move> {
    const t = rt.slots.tarot!;
    const d = TarotAI.decide(Tarot.tarotView(t, seat), seat, this.table.botLevel(rt), Math.random, Tarot.play);
    if ('play' in d && d.handful && Tarot.declareHandful(t, seat, d.handful)) await this.sayHandful(rt, seat);
    return 'play' in d ? { play: d.play } : d;
  }
  firstLegal(rt: RoomRt, seat: string) {
    return Tarot.firstLegal(rt.slots.tarot!, seat);
  }

  /** Everyone passed: a new deal, the same seats, after a moment; else the seat whose turn it is (the écart: the
   *  taker, a longer pause). */
  next(rt: RoomRt, pause: number) {
    const t = rt.slots.tarot!,
      delay = this.table.robotDelay;
    if (t.phase === 'done')
      return t.result
        ? null
        : { deal: 'new' as const, what: 'a new deal (everyone passed)', ms: Math.max(1500, delay) };
    if (t.turn === null) return null;
    return { turn: t.turn, ms: delay * Math.max(pause, t.phase === 'dog' ? 2 : 1) };
  }

  /** The deal's end: each mark to the seat's last player (everyone passed: nothing to count). */
  count(rt: RoomRt): Count | null {
    const t = rt.slots.tarot!,
      r = t.result;
    if (t.phase !== 'done') return null;
    if (!r) return { rows: [], lines: async () => [] };
    return {
      rows: t.seats.map(seat => {
        const mark = r.marks[seat] ?? 0;
        return {
          seat,
          pts: mark,
          record: { won: mark > 0, points: mark, taker: seat === r.taker, partner: seat === r.partner },
        };
      }),
      lines: async () => {
        const taken = r.marks[r.taker] ?? 0;
        return [
          `${await this.table.seatName(rt, r.taker)} ${r.won ? 'gagne' : 'chute'} sa ${Tarot.BIDS[r.bid].name} ` +
            `(${String(r.made).replace('.', ',')} points pour ${r.need}) : ${taken > 0 ? '+' : ''}${taken}.`,
        ];
      },
    };
  }

  /** A poignée shown: said in the chat, its trumps seen by everyone (the table shows them a moment). */
  private async sayHandful(rt: RoomRt, seat: string) {
    const h = rt.slots.tarot!.handfuls[seat]!;
    await this.voice.say(
      rt,
      `${await this.table.seatName(rt, seat)} montre une ${Tarot.HANDFUL_NAMES[h.level - 1]} (${h.cards.length} atouts).`,
    );
  }

  /** A player shows a poignée, before his first card. */
  async handful(rt: RoomRt, me: string, level: 1 | 2 | 3) {
    const t = rt.slots.tarot,
      seat = Table.seatOfUser(rt.slots.cards.seats, me);
    if (!t || !seat || !Tarot.declareHandful(t, seat.id, level)) {
      const size = Tarot.handfulSizes(t?.seats.length ?? 4)[level - 1];
      throw new UserError(`Poignée impossible : ${size} atouts à montrer, avant ta première carte.`);
    }
    await this.sayHandful(rt, seat.id);
    await this.table.emit(rt);
  }

  /** The taker announces a chelem, before the first card: he leads. */
  async chelem(rt: RoomRt, me: string) {
    const t = rt.slots.tarot,
      seat = Table.seatOfUser(rt.slots.cards.seats, me);
    if (!t || !seat || !Tarot.announceChelem(t, seat.id)) {
      throw new UserError("Le chelem s'annonce par le preneur, avant la première carte.");
    }
    await this.voice.say(rt, `${await this.table.seatName(rt, seat.id)} annonce un chelem : tous les plis !`);
    await this.table.after(rt, null);
  }
}
