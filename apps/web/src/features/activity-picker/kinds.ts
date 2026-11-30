// The kinds of activity of the /activity window (openspec: chat-activity), and their exact formats where there are
// several — a card game with its numbers of players. An activity the V1 can't play yet (not in READY_ACTIVITIES) is
// shown greyed, « bientôt »; the one played is marked « en cours », and greyed with its reason when choosing it again
// would change nothing (openspec: update-chat-commands, decisions 8 and 9).
import {
  ACTIVITY_NAMES,
  CARD_GAMES,
  DISK_MODE_NAMES,
  READY_ACTIVITIES,
  cardsChoice,
  sameChoice,
  type ActivityChoice,
  type CardGameKey,
  type PlayedFormats,
} from '@slopesque/shared';
import type { ArtKind } from './ActivityArt';

export interface Format {
  label: string;
  help: string;
  choice: ActivityChoice;
  soon?: boolean;
  /** A card game's numbers of players (several: chosen with it). */
  seats?: readonly number[];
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
      seats: g.players,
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

/** A format with a choice of players (the card games but the Coinche). */
export const severalSeats = (f: Format) => (f.seats?.length ?? 0) > 1;

/** A format (or a kind without one) as the window shows it, the number of players `seats` chosen for a card game: its
 *  choice; whether it is the one played (« en cours »: the game of the table, whatever its number); why it can't be
 *  chosen — it would change nothing (the same choice: sameChoice) —, or null. */
export function formatView(choice: ActivityChoice, now: ActivityChoice, played: PlayedFormats, seats: number | null) {
  const c = choice.activity === 'cards' && seats !== null ? cardsChoice(choice.cardGame, seats) : choice;
  const current =
    now.activity === c.activity &&
    (c.activity === 'cards'
      ? now.activity === 'cards' && now.cardGame === c.cardGame
      : c.activity !== 'disk' || now.activity !== 'disk' || (now.mode ?? played.diskMode) === c.mode);
  const why = !sameChoice(now, c, played)
    ? null
    : seats !== null
      ? `En cours à ${seats} joueurs : choisis un autre nombre pour changer.`
      : 'En cours : rien à changer.';
  return { choice: c, current, why };
}

/** What a choice does: at once (the host), a vote in the chat (the others), or nothing while a vote runs. */
export function howText(host: boolean, busy: boolean) {
  if (host) return "Tu es l'hôte : l'activité change tout de suite.";
  if (busy) return 'Un vote est déjà en cours dans le chat : attends sa fin.';
  return "Ton choix sera proposé au vote dans le chat : 2 minutes, la majorité l'emporte, et la moitié des joueurs connectés doit voter.";
}
