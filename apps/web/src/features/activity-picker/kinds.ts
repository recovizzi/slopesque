// The kinds of activity of the /activity window (openspec: chat-activity), and their exact formats where there are
// several. An activity the V1 can't play yet (not in READY_ACTIVITIES) is shown greyed, « bientôt ».
import {
  ACTIVITY_NAMES,
  CARD_GAMES,
  DISK_MODE_NAMES,
  READY_ACTIVITIES,
  cardsChoice,
  type ActivityChoice,
  type CardGameKey,
} from '@slopesque/shared';
import type { ArtKind } from './ActivityArt';

export interface Format {
  label: string;
  help: string;
  choice: ActivityChoice;
  soon?: boolean;
}
export interface Kind {
  id: ArtKind;
  name: string;
  help: string;
  choice?: ActivityChoice;
  formats?: Format[];
}

/** What each card game's format says (its name and seats from the protocol's catalogue, CARD_GAMES). */
const CARD_HELP: Record<CardGameKey, string> = {
  tdc: 'Se débarrasser de ses cartes le premier · de 3 à 8 joueurs',
  tarot: 'Le preneur contre les autres · à 4, ou à 5 avec un Roi appelé',
  holdem: 'Le poker en tournoi, jetons fictifs · de 2 à 8 joueurs',
  coinche: 'La belote coinchée, deux contre deux · 4 joueurs',
};

export const KINDS: Kind[] = [
  {
    id: 'disk',
    name: ACTIVITY_NAMES.disk,
    help: 'Placer un mot entre deux extrémités',
    formats: [
      {
        label: DISK_MODE_NAMES.ray,
        help: 'Chacun place son rayon où il veut',
        choice: { activity: 'disk', mode: 'ray' },
      },
      {
        label: DISK_MODE_NAMES.amphi,
        help: "Un siège par candidat, l'hôte choisit une colonne",
        choice: { activity: 'disk', mode: 'amphi' },
      },
    ],
  },
  { id: 'poll', name: ACTIVITY_NAMES.poll, help: 'Une question, les réponses de tous', choice: { activity: 'poll' } },
  {
    id: 'wheel',
    name: ACTIVITY_NAMES.wheel,
    help: 'Tirer au sort parmi des propositions',
    choice: { activity: 'wheel' },
  },
  { id: 'chat', name: ACTIVITY_NAMES.chat, help: 'Discuter, sans jeu', choice: { activity: 'chat' } },
  {
    id: 'cards',
    name: ACTIVITY_NAMES.cards,
    help: 'Des jeux de cartes à plusieurs',
    formats: CARD_GAMES.map(g => ({
      label: g.name,
      help: CARD_HELP[g.key],
      choice: cardsChoice(g.key),
    })),
  },
  {
    id: 'web',
    name: 'Jeux web',
    help: "Le jeu d'un autre site, dans le salon",
    formats: [
      { label: ACTIVITY_NAMES.lowtide, help: 'Course de bateaux, sur sa propre page', choice: { activity: 'lowtide' } },
    ],
  },
];

export const ready = (c: ActivityChoice) => READY_ACTIVITIES.includes(c.activity);
/** An activity chosen without its format (the host's « Activité » list in Partie), in the table's format: the
 *  Demi-disque keeps its mode, the cards resume the game the table plays or last played (`CardsView.game`: the Trou du
 *  cul for a table that never played; the Tarot with the table's seats) (openspec: update-chat-commands). */
export const activityAlone = (a: ActivityChoice['activity'], table: CardGameKey): ActivityChoice =>
  a === 'disk' ? { activity: 'disk', mode: null } : a === 'cards' ? cardsChoice(table) : { activity: a };
/** The kind an activity belongs to (Low Tide: the web games). */
export const kindOf = (activity: string) => (activity === 'lowtide' ? 'web' : activity);
/** A kind none of whose formats can be played yet. */
export const kindOff = (k: Kind) => (k.choice ? !ready(k.choice) : !k.formats!.some(f => ready(f.choice)));

/** What a choice does: at once (the host), a vote in the chat (the others), or nothing while a vote runs. */
export function howText(host: boolean, busy: boolean) {
  if (host) return "Tu es l'hôte : l'activité change tout de suite.";
  if (busy) return 'Un vote est déjà en cours dans le chat : attends sa fin.';
  return "Ton choix sera proposé au vote dans le chat : 2 minutes, la majorité l'emporte, et la moitié des joueurs connectés doit voter.";
}
