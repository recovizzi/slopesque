// The versions' words (openspec add-book-app, « Enregistrement et versions »): when a version was kept, as the window
// says it (« aujourd’hui, 15:42 », « hier, 21:10 », « 10 déc., 18:03 »), the name of a version saved without one
// (« Version du 10 déc., 18:03 »), and where it comes from (a publication, an export, the state before a restore).
import type { VersionOrigin } from '@slopesque/book';
import { clockTime, daysBetween } from '../../../../lib/moments';
import type { VersionInfo } from './api';

/** The versions the menu shows. */
export const RECENT_VERSIONS = 5;

/** « Ouvrir en lecture » before the 3D preview comes. */
export const READ_LATER = 'Arrive avec l’aperçu.';

/** What the window says of each origin (a version made by hand says nothing). */
export const ORIGIN_LABELS: Readonly<Record<VersionOrigin, string | null>> = {
  manual: null,
  publish: 'publiée',
  export: 'exportée',
  restore: 'avant restauration',
};

/** « 10 déc. », and the year when it is not this one. */
function day(at: number, now: number): string {
  const sameYear = new Date(at).getFullYear() === new Date(now).getFullYear();
  return new Date(at).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: sameYear ? undefined : 'numeric',
  });
}

/** « aujourd’hui, 15:42 », « hier, 21:10 », « 10 déc., 18:03 ». */
export function versionWhen(at: number, now: number): string {
  const d = daysBetween(at, now);
  const name = d === 0 ? 'aujourd’hui' : d === 1 ? 'hier' : day(at, now);
  return `${name}, ${clockTime(at)}`;
}

/** The name a version saved without one takes: « Version du 10 déc., 18:03 ». */
export const defaultVersionName = (at: number, now = at): string => `Version du ${day(at, now)}, ${clockTime(at)}`;

/** The name a version is shown under: its own, else the one of its date. */
export const versionName = (v: VersionInfo): string => v.name.trim() || defaultVersionName(Date.parse(v.at));

/** Its row's line: when, and where it comes from. */
export function versionLine(v: VersionInfo, now: number): string {
  const origin = ORIGIN_LABELS[v.origin];
  const when = versionWhen(Date.parse(v.at), now);
  return origin ? `${when} · ${origin}` : when;
}
