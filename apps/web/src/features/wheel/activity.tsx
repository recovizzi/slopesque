// The Roulette's entry in the activities' registry (app/activity.ts, app/activities.ts): its stage, its picture and
// words in the /activity window and command, Partie (its settings are on the stage itself).
import type { ActivityDef } from '../../app/activity';
import { Note } from '../../design';
import { WheelStage } from './WheelStage';

function WheelSettings() {
  return (
    <Note>
      Les propositions et leurs poids se règlent dans la zone de jeu : tout le monde voit la roue se construire.
    </Note>
  );
}

export const WHEEL_ACTIVITY: ActivityDef<'wheel'> = {
  key: 'wheel',
  icon: 'wheel',
  window: {
    art: (
      <>
        <g transform="translate(40 28)">
          <path d="M0 0L0-21A21 21 0 0 1 21 0Z" fill="var(--act-yellow)" />
          <path d="M0 0L21 0A21 21 0 0 1 0 21Z" fill="var(--act-red)" />
          <path d="M0 0L0 21A21 21 0 0 1-21 0Z" fill="var(--act-green)" />
          <path d="M0 0L-21 0A21 21 0 0 1 0-21Z" fill="var(--act-blue)" />
          <circle r="4" fill="var(--act-white)" stroke="var(--act-ink)" strokeWidth="1.5" />
        </g>
        <path d="M40 2l-5 7h10z" fill="var(--act-ink)" />
      </>
    ),
    help: 'Tirer au sort parmi des propositions',
  },
  command: { code: 'roulette', names: ['roulette', 'roue', 'wheel'] },
  alone: () => ({ activity: 'wheel' }),
  Stage: WheelStage,
  partie: {
    help: "Une roue de propositions, chacune avec un poids, construite dans la zone de jeu sous les yeux de tous ; l'hôte la lance, l'aiguille désigne le résultat. Pas de points.",
    title: 'Paramètres de la roulette',
    Settings: WheelSettings,
    rows: room => [
      [
        'Propositions',
        "Écrites par l'hôte dans la zone de jeu",
        String(room.wheel.items.filter(i => i.label.trim()).length),
      ],
      ['Tirage', 'Le numéro du tirage en cours', `n° ${room.wheel.round}`],
    ],
  },
};
