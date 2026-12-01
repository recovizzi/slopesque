// What the Sondage's composer sends with a poll (openspec: add-poll-app), without DOM: its settings, the line that sums
// them up, the intent `poll:post`.
import { Poll } from '@slopesque/engines';
import { POLL_DURATIONS } from '@slopesque/shared';
import { fmtDuration, publishBody, votes, type Draft } from '../model';

export type Duration = (typeof POLL_DURATIONS)[number];
/** The poll's own settings: kept from one poll to the next; `min` null: the default one (half of the players online). */
export interface SendSettings {
  seconds: Duration;
  secret: boolean;
  min: number | null;
}

/** A duration of the list (the host's setting, read as a number), else 5 min. */
export const asDuration = (s: number): Duration => POLL_DURATIONS.find(d => d === s) ?? 300;

/** The first settings: the room's Sondage settings (Profil → Partie), the default minimum. */
export const firstSettings = (room: { seconds: number; secret: boolean }): SendSettings => ({
  seconds: asDuration(room.seconds),
  secret: room.secret,
  min: null,
});

/** « Ouvert 5 min dans le chat · validé à partir de 3 votes ». */
export const summary = (s: SendSettings, min: number) =>
  `Ouvert ${fmtDuration(s.seconds)} dans le chat · validé à partir de ${votes(min)}`;

/** The intent `poll:post`: the poll as the activity publishes it, and its own settings. */
export const postBody = (d: Draft, s: SendSettings) => ({ ...publishBody(d), ...s });

/** It can be sent: its question, and each choice a text or a picture. */
export const canSend = (d: Draft) => Poll.ready(d);
