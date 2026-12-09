// The Texas Hold'em's entry in the card games' registry (game.ts, games.ts): its table (the seats still in the game,
// for a watcher; no wait for a seat in a game of elimination), its rules, its steps (holdem-step.tsx), its settings
// and words in Partie and in the /activity window.
import type { CardGameUi } from '../game';
import { HOLDEM_STEPS } from './holdem-step';
import { HoldemRules } from './HoldemRules';
import { HOLDEM_SETTINGS } from './HoldemSettings';
import { HoldemTable } from './HoldemTable';

export const HOLDEM_GAME: CardGameUi<'holdem'> = {
  key: 'holdem',
  Table: p => (
    <HoldemTable
      g={p.view}
      me={p.seat}
      host={p.host}
      who={p.who}
      late={p.late}
      seats={p.join(p.c.seats.filter(st => !p.view.out.includes(st.id) || p.view.over))}
      fresh={p.queue.fresh}
      pay={p.queue.pay}
      act={p.act}
    />
  ),
  Rules: HoldemRules,
  steps: HOLDEM_STEPS,
  noWaiting: true,
  round: 'la donne',
  next: 'partie',
  help: 'Le poker No Limit en tournoi, avec des jetons fictifs : deux cartes cachées, cinq communes, des mises à chaque tour ; le dernier à garder des jetons gagne. Points selon la place.',
  players: { note: n => (n === 2 ? ' (en tête-à-tête)' : '') },
  settings: HOLDEM_SETTINGS,
  pick: 'Le poker en tournoi, jetons fictifs · de 2 à 8 joueurs',
  command: {
    code: 'holdem',
    names: ['texas holdem', 'texasholdem', "texas hold'em", 'texas hold em', "hold'em", 'holdem', 'texas', 'poker'],
    rank: 3,
  },
};
