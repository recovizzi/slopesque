// The marks of the card table that its animations find (imperative, outside React: cards-anim.ts, holdem-anim.tsx,
// the views' queue, the Tarot's écart), as selectors read only from here. Who writes each one: the table's skeleton
// (CardTable: `.cards-game`, `[data-pile]`), a seat's pill (`data-seat`), TableCard (`.on-table[data-card]`), Hand
// (`.in-hand[data-card]`), my pile of won tricks (WonPile: `.won-pile`), a Coinche player's pile (`data-pile-of`), the
// Hold'em's felt (`data-bet`, `data-pot`, `data-deck`, `data-hole`, `.hd-board`), the Tarot's écart (`data-ecart`).
// A piece that drops its mark breaks a flight without an error: the e2e suites (cards, holdem, coinche) play them.
const q = (id: string) => CSS.escape(id);

/** The table itself: the flights fly in its layers (`launch`). */
export const GAME = '.cards-game';
/** The middle of the table, where the cards are played. */
export const PILE = '[data-pile]';
/** The cards played in the middle. */
export const PILE_CARDS = '.cg-pile .on-table';
/** My pile of won tricks. */
export const WON_PILE = '.won-pile';
/** A seat's pill (the Hold'em: its place). */
export const seatAt = (seat: string) => `[data-seat="${q(seat)}"]`;
/** A card on the table. */
export const onTable = (card: string) => `.on-table[data-card="${q(card)}"]`;
/** A card of my hand. */
export const inHand = (card: string) => `.in-hand[data-card="${q(card)}"]`;
/** A card of the Tarot's hand (its écart's flights). */
export const tarotHandCard = (card: string) => `.cg-hand [data-card="${q(card)}"]`;
/** A card put in the Tarot's écart. */
export const ecartCard = (card: string) => `[data-ecart="${q(card)}"]`;
/** A player's own pile of won tricks (the Coinche). */
export const pileOf = (seat: string) => `[data-pile-of="${q(seat)}"]`;

/** The Hold'em: a seat's bet on the felt, its chips. */
export const betAt = (seat: string) => `[data-bet="${q(seat)}"]`;
export const betChips = (seat: string) => `${betAt(seat)} .hd-chips`;
/** The Hold'em: the pot, its chips, the deck. */
export const POT = '[data-pot]';
export const POT_CHIPS = '[data-pot] .hd-chips';
export const DECK = '[data-deck]';
/** The Hold'em: a card of the board; a seat's hole card (`i`: 0 or 1). */
export const boardCard = (card: string) => `.hd-board [data-card="${q(card)}"]`;
export const holeAt = (seat: string, i: number) => `[data-hole="${q(seat)}:${i}"]`;
