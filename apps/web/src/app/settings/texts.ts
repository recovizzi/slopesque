// What the Partie tab says of each activity: what it is, the heading of its settings. (Their names: the protocol's
// catalogue, ACTIVITY_NAMES; a card game's words: features/cards/settings/texts.ts.)
import type { ActivityChoice } from '@slopesque/shared';

export const ACT_HELP: Record<ActivityChoice['activity'], string> = {
  disk: "Un mot par tour, placé entre deux extrémités ; des points selon la distance à la réponse de l'hôte.",
  wheel:
    "Une roue de propositions, chacune avec un poids, construite dans la zone de jeu sous les yeux de tous ; l'hôte la lance, l'aiguille désigne le résultat. Pas de points.",
  chat: 'Pas de jeu : le chat en plein écran, la liste des joueurs à gauche. Les scores sont gardés.',
  cards:
    "Des jeux de cartes à plusieurs : le Trou du cul, le Tarot, le Texas Hold'em et la Coinche. Les manches donnent des points au classement.",
};

/** The heading of the host's settings, by activity. */
export const SETTINGS_TITLES: Record<ActivityChoice['activity'], string> = {
  disk: 'Paramètres du demi-disque',
  wheel: 'Paramètres de la roulette',
  chat: 'Paramètres du chat',
  cards: 'Paramètres des cartes',
};
