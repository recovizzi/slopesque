// La Coinche's entry in the card games' registry (game.ts, games.ts): its table, its rules, its steps
// (coinche-step.tsx), its settings and words in Partie and in the /activity window.
import { CARD_GAME_NAMES } from '@slopesque/shared';
import type { CardGameUi } from '../game';
import { COINCHE_STEPS } from './coinche-step';
import { CoincheRules } from './CoincheRules';
import { COINCHE_SETTINGS } from './CoincheSettings';
import { CoincheTable } from './CoincheTable';
import { nextDeal } from './model';

export const COINCHE_GAME: CardGameUi<'coinche'> = {
  key: 'coinche',
  Table: p => (
    <CoincheTable
      g={p.view}
      me={p.seat}
      host={p.host}
      who={p.who}
      late={p.late}
      seats={p.join()}
      showLast={p.showLast}
      wonView={p.wonView}
      count={p.queue === p.view.deal}
      next={nextDeal(p.c.next, p.c.seats)}
      act={p.act}
    />
  ),
  Rules: CoincheRules,
  steps: COINCHE_STEPS,
  title: () => `${CARD_GAME_NAMES.coinche}, 2 contre 2`,
  round: 'la donne',
  next: 'donne',
  help: "La belote coinchée, deux contre deux : enchères de 80 à 160 (ou le capot) avec une couleur d'atout, coinche et surcoinche ; Valet et 9 d'atout les plus forts, belote-rebelote ; partie en 1 000 points ou plus.",
  players: { note: () => ' (deux contre deux)' },
  settings: COINCHE_SETTINGS,
  pick: 'La belote coinchée, deux contre deux · 4 joueurs',
  command: { code: 'coinche', names: ['coinche', 'belote coinchee', 'belote', 'contree', 'couinche'], rank: 2 },
};
