// What Partie says of each card game: what it is, its numbers of seats, the robots' levels. (Their names: the
// protocol's catalogue, CARD_GAME_NAMES.)
import { Bots } from '@slopesque/engines';
import { CARD_PLAYERS, type BotLevel, type CardGameKey } from '@slopesque/shared';

export const GAME_HELP: Record<CardGameKey, string> = {
  tdc: 'Aussi appelé Président. Se débarrasser de ses cartes le premier : les rôles de la manche donnent des points et des échanges de cartes.',
  tarot:
    "À 4 : le preneur contre les trois autres ; à 5, il appelle un Roi. Enchères (Prise, Garde, Garde sans, Garde contre), chien et écart, 21 atouts et l'Excuse ; les points du preneur dépendent de ses bouts.",
  coinche:
    "La belote coinchée, deux contre deux : enchères de 80 à 160 (ou le capot) avec une couleur d'atout, coinche et surcoinche ; Valet et 9 d'atout les plus forts, belote-rebelote ; partie en 1 000 points ou plus.",
  holdem:
    'Le poker No Limit en tournoi, avec des jetons fictifs : deux cartes cachées, cinq communes, des mises à chaque tour ; le dernier à garder des jetons gagne. Points selon la place.',
};

/** The robots' levels, weakest first, and their names. */
export const BOT_LEVELS: readonly BotLevel[] = ['facile', 'moyen', 'fort'];
export const LEVEL_NAMES: Record<BotLevel, string> = Bots.LEVELS;

/** A card game's numbers of seats in « Joueurs », those fewer than the `seated` players greyed (openspec:
 *  fix-seating-order: only robots lose a seat). */
export const seatOptions = (game: CardGameKey, seated: number) =>
  CARD_PLAYERS[game].map(n => ({
    value: n,
    label: `${n} joueurs${game === 'tarot' && n === 5 ? ' (le preneur appelle un Roi)' : game === 'holdem' && n === 2 ? ' (en tête-à-tête)' : game === 'coinche' ? ' (deux contre deux)' : ''}`,
    disabled: n < seated,
  }));
/** Why some numbers are greyed, or nothing when none is. */
export const tooFewNote = (game: CardGameKey, seated: number) =>
  seated > CARD_PLAYERS[game][0] ? ` ${seated} joueurs sont assis : pas moins de ${seated} places.` : '';
