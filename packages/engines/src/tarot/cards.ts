// Tarot cards: the types (card, bid, deal state), the deck, card points and names, the hand's order.
import { SUIT_NAME, rankLabel, type Suit } from '../deck.js';

export type Kind = 'suit' | 'trump' | 'excuse';
/** A card: a suit card (r 1 … 14: 11 Valet, 12 Cavalier, 13 Dame, 14 Roi), a trump (r 1 … 21) or the Excuse (r 0). */
export interface TCard {
  id: string;
  kind: Kind;
  r: number;
  s?: Suit;
}
export type Bid = 'pass' | 'prise' | 'garde' | 'sans' | 'contre';
/** A move by the rules: a bid, the call of a King (at 5), the écart (the taker's), a card. */
export type Move = { bid: Bid } | { call: string } | { discard: TCard[] } | { play: TCard };
/** What a contract does with the chien: shown to all and taken by the taker, who makes his écart (`taken`); not seen,
 *  counted in the taker's tricks (`counted`); not seen, counted in the defence's (`defence`). */
export type DogFate = 'taken' | 'counted' | 'defence';
export const BIDS: Record<Exclude<Bid, 'pass'>, { name: string; mult: number; dog: DogFate }> = {
  prise: { name: 'Prise', mult: 1, dog: 'taken' },
  garde: { name: 'Garde', mult: 2, dog: 'taken' },
  sans: { name: 'Garde sans', mult: 4, dog: 'counted' },
  contre: { name: 'Garde contre', mult: 6, dog: 'defence' },
};
export const ORDER: Bid[] = ['pass', 'prise', 'garde', 'sans', 'contre'];
export const NEED = [56, 51, 41, 36]; // points to make, by the number of bouts

export interface TPlay {
  by: string;
  card: TCard;
}
export interface TResult {
  taker: string;
  partner: string | null;
  bid: Exclude<Bid, 'pass'>;
  bouts: number;
  need: number;
  made: number;
  won: boolean;
  score: number;
  marks: Record<string, number>;
  petit: 'taker' | 'defense' | null; // the Petit au bout: the side that took it in the last trick
  handfuls: number; // the poignées' points (for the side that won the deal: + for the taker)
  chelem: number; // the chelem's points (+400, +200, −200…)
}
/** Poignées (FFT): the trumps to show for a simple, double, triple one (at 4, at 5) and their points. */
export const handfulSizes = (players: number) => (players === 5 ? [8, 10, 13] : [10, 13, 15]);
export const HANDFUL_POINTS = [20, 30, 40];
export const HANDFUL_NAMES = ['simple poignée', 'double poignée', 'triple poignée'];
/** The poignée shown at this level from this hand: exactly its number of trumps, the lowest ones (the player doesn't
 *  choose them); the Excuse only if no other trump is left hidden. Empty if the hand doesn't reach it. */
export function handfulCards(hand: TCard[], players: number, level: 1 | 2 | 3): TCard[] {
  const size = handfulSizes(players)[level - 1]!,
    trumps = hand.filter(c => c.kind === 'trump').sort((a, b) => a.r - b.r),
    excuse = hand.find(c => c.kind === 'excuse');
  if (trumps.length >= size) return trumps.slice(0, size);
  return excuse && trumps.length === size - 1 ? [...trumps, excuse] : [];
}
/** The chelem (FFT): announced and made, made without announcing, announced and missed; and against the taker when
 *  the defence takes every trick. Not multiplied by the contract. */
export const CHELEM = { announced: 400, made: 200, missed: -200, lost: -200 } as const;
export interface Tarot {
  seats: string[]; // 4 or 5 players; the dealer is the last, the first bids and leads
  hands: Record<string, TCard[]>;
  chien: TCard[];
  phase: 'bid' | 'call' | 'dog' | 'play' | 'done';
  called: TCard | null; // at 5: the card the taker called
  partner: string | null; // … who holds it (the taker himself, or null if it is in the chien)
  revealed: boolean; // … the called card has been played: everyone knows the partner
  bids: Record<string, Bid>;
  turn: string | null;
  taker: string | null;
  bid: Exclude<Bid, 'pass'> | null;
  ecart: TCard[]; // the taker's discards (or the chien, for Garde sans / contre)
  trick: TPlay[];
  lastTrick: TPlay[];
  won: Record<string, TCard[]>; // the cards of each player's tricks (the count)
  tricks: Record<string, TPlay[][]>; // each player's won tricks, as played (to look at them again)
  lastWinner: string | null; // who took the last trick
  deal: number;
  startedAt: number;
  result: TResult | null;
  note: string; // « Tout le monde a passé : nouvelle donne. »
  shownChien: TCard[]; // the chien as shown to everyone (Prise, Garde): what all the players saw
  chelem: string | null; // the taker announced a chelem (he leads)
  handfuls: Record<string, { level: 1 | 2 | 3; cards: TCard[] }>; // the poignées shown, by seat
  started: string[]; // the seats that played their first card (a poignée is shown before it)
  winners: string[]; // who took each trick, in order
}

export const SUITS: Suit[] = ['S', 'H', 'C', 'D']; // in the hand: black, red, black, red
export const isBout = (c: TCard) => c.kind === 'excuse' || (c.kind === 'trump' && (c.r === 1 || c.r === 21));
/** Card points (×2 to stay in integers: the deck makes 182 half-points = 91). */
export function halfPoints(c: TCard) {
  if (isBout(c)) return 9;
  if (c.kind === 'trump') return 1;
  return c.r === 14 ? 9 : c.r === 13 ? 7 : c.r === 12 ? 5 : c.r === 11 ? 3 : 1;
}
export const points = (cs: TCard[]) => cs.reduce((s, c) => s + halfPoints(c), 0) / 2;
export const suitLabel = (r: number) => rankLabel(r, { 12: 'C', 13: 'D', 14: 'R' });
export const cardName = (c: TCard) =>
  c.kind === 'excuse'
    ? "l'Excuse"
    : c.kind === 'trump'
      ? c.r === 1
        ? 'le Petit'
        : `le ${c.r} d'atout`
      : `${({ 11: 'Valet', 12: 'Cavalier', 13: 'Dame', 14: 'Roi' } as Record<number, string>)[c.r] ?? c.r} de ${SUIT_NAME[c.s!]}`;

export function deck(): TCard[] {
  const suits = SUITS.flatMap(s =>
    Array.from({ length: 14 }, (_, i) => ({ id: `${s}${i + 1}`, kind: 'suit' as Kind, r: i + 1, s })),
  );
  const trumps = Array.from({ length: 21 }, (_, i) => ({ id: `T${i + 1}`, kind: 'trump' as Kind, r: i + 1 }));
  return [...suits, ...trumps, { id: 'EX', kind: 'excuse', r: 0 }];
}

/** The hand's order: the suits (alternating colours), then the trumps, the Excuse last. */
export function sortHand(cs: TCard[]) {
  const key = (c: TCard) =>
    c.kind === 'suit' ? SUITS.indexOf(c.s!) * 100 + c.r : c.kind === 'trump' ? 1000 + c.r : 2000;
  return cs.sort((a, b) => key(a) - key(b));
}
