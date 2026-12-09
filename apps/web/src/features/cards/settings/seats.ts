// « Joueurs » in Partie: a card game's numbers of seats (what each means at it: its entry's `players.note`), never
// fewer than the players seated (openspec: fix-seating-order: only robots lose a seat).
import { CARD_PLAYERS, type CardGameKey } from '@slopesque/shared';
import { cardGame } from '../games';

/** A card game's numbers of seats in « Joueurs », those fewer than the `seated` players greyed. */
export const seatOptions = (game: CardGameKey, seated: number) =>
  CARD_PLAYERS[game].map(n => ({
    value: n,
    label: `${n} joueurs${cardGame(game).players.note(n)}`,
    disabled: n < seated,
  }));
/** Why some numbers are greyed, or nothing when none is. */
export const tooFewNote = (game: CardGameKey, seated: number) =>
  seated > CARD_PLAYERS[game][0] ? ` ${seated} joueurs sont assis : pas moins de ${seated} places.` : '';
