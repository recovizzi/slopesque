// What the Sondage's composer sends with a poll (openspec: add-poll-app), without DOM: its settings, the line that sums
// them up, the intent `poll:post`.
import { Poll } from '@slopesque/engines';
import { POLL_DURATIONS } from '@slopesque/shared';
import { draftBody, fmtDuration, votes, type Draft } from '../model';

export type Duration = (typeof POLL_DURATIONS)[number];
/** The poll's own settings: kept from one poll to the next; `min` null: the default one (half of the players online). */
export interface SendSettings {
  seconds: Duration;
  secret: boolean;
  min: number | null;
}

/** A duration of the list (a select's value, read as a number), else 5 min. */
export const asDuration = (s: number): Duration => POLL_DURATIONS.find(d => d === s) ?? 300;

/** The first settings (openspec: remove-poll-activity): 5 min, nominative, the default minimum. */
export const FIRST_SETTINGS: SendSettings = { seconds: 300, secret: false, min: null };

/** « Ouvert 5 min dans le chat · validé à partir de 3 votes ». */
export const summary = (s: SendSettings, min: number) =>
  `Ouvert ${fmtDuration(s.seconds)} dans le chat · validé à partir de ${votes(min)}`;

/** The intent `poll:post`: the poll itself, and its own settings. */
export const postBody = (d: Draft, s: SendSettings) => ({ ...draftBody(d), ...s });

/** It can be sent: its question, and each choice a text or a picture. */
export const canSend = (d: Draft) => Poll.ready({ ...d, pictures: d.pics });
