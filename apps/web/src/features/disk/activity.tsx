// The Demi-disque's entry in the activities' registry (app/activity.ts, app/activities.ts): its stage, its modes,
// its picture and words in the /activity window and command, its settings in Partie and what the others read of them.
import { DISK_MODE_NAMES, type RoomState } from '@slopesque/shared';
import type { ActivityDef, InfoRow } from '../../app/activity';
import { Ends } from '../../app/settings/Ends';
import { DiskSettings } from './DiskSettings';
import { DiskStage } from './DiskStage';

/** Its settings as the players who aren't the host read them (the pending ones first). */
function diskRows(room: RoomState): InfoRow[] {
  const d = { ...room.disk.rules, ...room.disk.pending },
    amphi = d.mode === 'amphi';
  return [
    ['Sujet', 'La question posée à chaque tour', d.topic],
    ['Extrémités', 'Les deux bouts du demi-disque', <Ends from={d.left} to={d.right} />],
    [
      'Mode de scrutin',
      amphi ? "Une colonne pour l'hôte, un siège par candidat" : 'Chacun place son rayon où il veut',
      DISK_MODE_NAMES[amphi ? 'amphi' : 'ray'],
    ],
    ['Temps de réponse', 'Pour placer sa réponse', `${d.roundSeconds} s`],
  ];
}

export const DISK_ACTIVITY: ActivityDef<'disk'> = {
  key: 'disk',
  icon: 'halfDisk',
  window: {
    art: (
      <>
        <path
          d="M10 46A30 30 0 0 1 70 46Z"
          fill="var(--act-pale)"
          stroke="var(--act-accent)"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <path d="M40 46L58 24" stroke="var(--act-amber)" strokeWidth="4" strokeLinecap="round" />
        <circle cx="40" cy="46" r="4" fill="var(--act-accent)" />
      </>
    ),
    help: 'Placer un mot entre deux extrémités',
  },
  command: { code: 'demi-disque', names: ['demi disque', 'disque', 'disk'] },
  formats: [
    {
      label: DISK_MODE_NAMES.ray,
      help: 'Chacun place son rayon où il veut',
      choice: { activity: 'disk', mode: 'ray' },
      code: 'rayon-libre',
      names: ['rayon libre', 'rayon', 'libre'],
    },
    {
      label: DISK_MODE_NAMES.amphi,
      help: "Un siège par candidat, l'hôte choisit une colonne",
      choice: { activity: 'disk', mode: 'amphi' },
      code: 'amphitheatre',
      names: ['amphitheatre', 'amphi'],
    },
  ],
  alone: () => ({ activity: 'disk', mode: null }),
  Stage: DiskStage,
  partie: {
    help: "Un mot par tour, placé entre deux extrémités ; des points selon la distance à la réponse de l'hôte.",
    title: 'Paramètres du demi-disque',
    Settings: DiskSettings,
    rows: diskRows,
    rounds: true,
  },
};
