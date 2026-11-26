// A Tarot move by the rules (a bid, the call of a King, the écart, a card), what the rules say when they refuse it,
// and a robot's simplest move on its seat's view (the engines' bots): what a robot plays when the rules refuse its own.
import { Tarot } from '@slopesque/engines';

export type Act = { bid: Tarot.Bid } | { call: string } | { discard: Tarot.TCard[] } | { play: Tarot.TCard };

/** The move by the rules (false: refused, the deal unchanged). */
export function step(t: Tarot.Tarot, seat: string, act: Act) {
  return 'bid' in act
    ? Tarot.bid(t, seat, act.bid)
    : 'call' in act
      ? Tarot.call(t, seat, act.call)
      : 'discard' in act
        ? seat === t.taker && Tarot.discard(t, act.discard)
        : !!act.play && Tarot.play(t, seat, act.play);
}

/** Why the rules refused it (said to the player). */
export function refused(t: Tarot.Tarot, act: Act) {
  return 'bid' in act
    ? 'Enchère impossible.'
    : 'call' in act
      ? 'Carte impossible à appeler.'
      : 'discard' in act
        ? `Écart impossible : ${Tarot.ecartSize(t)} cartes, ni Roi ni bout.`
        : 'Carte impossible : fournis la couleur, sinon coupe (en montant si tu peux).';
}

/** The simplest robot's move for this seat, on its view (at the écart, the seat is the taker's). */
export function simplest(t: Tarot.Tarot, seat: string): Act {
  const view = Tarot.tarotView(t, seat);
  if (t.phase === 'bid') return { bid: Tarot.botBid(view, seat) };
  if (t.phase === 'call') return { call: Tarot.botCall(view) };
  if (t.phase === 'dog') return { discard: Tarot.botDiscard(view) };
  return { play: Tarot.botPlay(view, seat) };
}
