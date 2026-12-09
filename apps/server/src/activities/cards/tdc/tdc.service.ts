// The Trou du cul (openspec: define-game-concept, Trou du cul): rounds on the same seats, the exchanges of the roles,
// the points of each role to the seat's last player, the robots on the free seats. Its rules at each step of the
// round, which the table runs (rounds.ts).
import { Injectable } from '@nestjs/common';
import { Tdc } from '@slopesque/engines';
import { CARD_GAME_NAMES } from '@slopesque/shared';
import { tdcPause } from '@slopesque/shared/pacing';
import type { RoomRt } from '../../../rooms/room-rt.js';
import { TableGame, type CardGame, type CardMove, type Count } from '../table.js';
import { CardsTable } from '../table.service.js';

declare module '../../../rooms/room-rt.js' {
  interface RoomSlots {
    tdc: Tdc.Tdc | null;
  }
}

/** A move: cards of one rank, or a pass. */
type Move = { play: Tdc.Card[] } | { pass: true };

@TableGame()
@Injectable()
export class TdcGame implements CardGame<Move> {
  readonly key = 'tdc';
  readonly name = CARD_GAME_NAMES.tdc;
  readonly round = 'la manche du Trou du cul';
  readonly nextRound = 'la donne suivante';
  readonly busy = 'Une manche est en cours.';
  readonly seatsRule = 'Le Trou du cul se joue de 3 à 8.';
  readonly defaultPlayers = 4;

  constructor(private readonly table: CardsTable) {}

  init(rt: RoomRt) {
    rt.slots.tdc = null;
  }
  clear(rt: RoomRt) {
    rt.slots.tdc = null;
  }
  state(rt: RoomRt) {
    return rt.slots.tdc;
  }
  inRound(rt: RoomRt) {
    return !!rt.slots.tdc && rt.slots.tdc.turn !== null;
  }
  turn(rt: RoomRt) {
    return rt.slots.tdc?.turn ?? null;
  }
  view(rt: RoomRt, seat: string | null) {
    const t = rt.slots.tdc;
    return { tdc: t ? Tdc.tdcView(t, seat) : null };
  }

  /** A new round: the same seats keep their roles (the exchanges) unless the table is new; said with its seats. */
  async start(rt: RoomRt) {
    const seats = rt.slots.cards.seats,
      names = new Map<string, string>();
    for (const s of seats) names.set(s.id, await this.table.seatName(rt, s.id));
    const t = (rt.slots.tdc = Tdc.deal(
      seats.map(s => s.id),
      rt.slots.tdc,
      id => names.get(id) ?? '?',
    ));
    const robots = seats.filter(s => !s.player).length;
    return [
      `Trou du cul, manche ${t.round} : ${seats.length} places${robots ? `, dont ${robots} robot${robots > 1 ? 's' : ''}` : ''}.`,
      ...t.exchanges.map(e => `Échange : ${e}`),
    ];
  }

  play(rt: RoomRt, seat: string, move: Move) {
    const t = rt.slots.tdc!;
    return ('play' in move ? Tdc.play(t, seat, move.play) : Tdc.pass(t, seat)) ? async () => 1 : null;
  }
  refused(_rt: RoomRt, _seat: string, move: Move) {
    return 'pass' in move
      ? 'Tu ouvres le pli : tu ne peux pas passer.'
      : 'Pas jouable : autant de cartes que le pli, de même valeur, plus fortes.';
  }
  /** cards:play (cards of my hand, as many as asked) or cards:pass. */
  cardMove(rt: RoomRt, seat: string, move: CardMove): Move {
    if ('pass' in move) return move;
    return { play: rt.slots.tdc!.hands[seat]!.filter(x => move.play.includes(x.id)).slice(0, move.play.length) };
  }
  /** On its seat's view, like the other robots. */
  decide(rt: RoomRt, seat: string) {
    return Tdc.botMove(Tdc.tdcView(rt.slots.tdc!, seat), seat);
  }
  firstLegal(rt: RoomRt, seat: string) {
    return Tdc.firstLegal(rt.slots.tdc!, seat);
  }

  /** The seat whose turn it is; a trick just taken is seen a moment before the next lead. */
  next(rt: RoomRt) {
    const t = rt.slots.tdc!;
    if (t.turn === null) return null;
    const opens = !t.trick.length && t.lastTrick.length > 0;
    return { turn: t.turn, ms: this.table.robotDelay * tdcPause(opens) };
  }

  /** The round's end: each role's points to the seat's last player, in the finishing order. */
  count(rt: RoomRt): Count | null {
    const t = rt.slots.tdc!;
    if (t.turn !== null) return null;
    const role = (seat: string) => t.roles[seat]!;
    return {
      rows: t.out.map(seat => ({
        seat,
        pts: Tdc.ROLES[role(seat)].points,
        record: { won: role(seat) === 'president', role: role(seat) },
      })),
      lines: async () => {
        const parts = [];
        for (const sid of t.out) parts.push(`${await this.table.seatName(rt, sid)} ${Tdc.ROLES[role(sid)].name}`);
        return [`Manche ${t.round} : ${parts.join(', ')}.`];
      },
    };
  }
}
