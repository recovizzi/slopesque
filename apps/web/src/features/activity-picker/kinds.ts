// The kinds of activity of the /activity window (openspec: chat-activity), and their exact formats where there are
// several — a card game with its numbers of players —, from the activities' registry (app/activities.ts), in its order.
// An activity or a format announced before it can be played (`soon`) is shown greyed, « bientôt »; the one played is
// marked « en cours », and greyed with its reason when choosing it again would change nothing (openspec:
// update-chat-commands, decisions 8 and 9).
import type { ReactNode } from 'react';
import { ACTIVITY_NAMES, cardsChoice, sameChoice, type ActivityChoice, type PlayedFormats } from '@slopesque/shared';
import { ACTIVITY_LIST } from '../../app/activities';
import type { ActivityFormat, ActivityKey, AnyActivity } from '../../app/activity';

export type Format = Pick<ActivityFormat, 'label' | 'help' | 'choice' | 'soon' | 'seats'>;
export interface Kind {
  id: ActivityKey;
  name: string;
  help: string;
  /** Its picture (ActivityArt). */
  art: ReactNode;
  /** What its formats' list says above them. */
  formatsHelp?: string;
  choice?: ActivityChoice;
  formats?: Format[];
  /** Announced, not playable yet (a kind with formats: when all of them are). */
  soon?: boolean;
}

/** The window's kinds: each activity of `list` (the registry's), its formats (an announced activity's announced with
 *  it), or its choice alone. */
export const kindsOf = (list: readonly AnyActivity[] = ACTIVITY_LIST): Kind[] =>
  list.map(a => ({
    id: a.key,
    name: ACTIVITY_NAMES[a.key],
    help: a.window.help,
    art: a.window.art,
    formatsHelp: a.window.formats,
    soon: a.soon,
    ...(a.formats
      ? { formats: a.formats.map(f => (a.soon ? { ...f, soon: true } : f)) }
      : { choice: { activity: a.key } as ActivityChoice }), // an activity without a format: its variant alone
  }));

/** A kind that can't be played yet: announced, or all of its formats are. */
export const kindOff = (k: Kind) => !!k.soon || (!!k.formats?.length && k.formats.every(f => f.soon));

/** A format with a choice of players (the card games but the Coinche). */
export const severalSeats = (f: Format) => (f.seats?.length ?? 0) > 1;

/** A format (or a kind without one) as the window shows it, the number of players `seats` chosen for a card game: its
 *  choice; whether it is the one played (« en cours »: the game of the table, whatever its number); why it can't be
 *  chosen — it would change nothing (the same choice: sameChoice), or it would leave some of the `seated` players of
 *  the game played without a seat (openspec: fix-seating-order) —, or null. */
export function formatView(
  choice: ActivityChoice,
  now: ActivityChoice,
  played: PlayedFormats,
  seats: number | null,
  seated = 0,
) {
  const c = choice.activity === 'cards' && seats !== null ? cardsChoice(choice.cardGame, seats) : choice;
  const current =
    now.activity === c.activity &&
    (c.activity === 'cards'
      ? now.activity === 'cards' && now.cardGame === c.cardGame
      : c.activity !== 'disk' || now.activity !== 'disk' || (now.mode ?? played.diskMode) === c.mode);
  const tooFew = current && seats !== null && seats < seated;
  const why = tooFew
    ? `${seated} joueurs sont assis : pas moins de ${seated} places.`
    : !sameChoice(now, c, played)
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
