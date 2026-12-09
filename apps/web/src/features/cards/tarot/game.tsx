// The Tarot's entry in the card games' registry (game.ts, games.ts): its table, its rules, its steps (tarot-step.tsx),
// its settings and words in Partie and in the /activity window.
import type { CardGameUi } from '../game';
import { TAROT_STEPS } from './tarot-step';
import { TarotRules } from './TarotRules';
import { TAROT_SETTINGS } from './TarotSettings';
import { TarotTable } from './TarotTable';

export const TAROT_GAME: CardGameUi<'tarot'> = {
  key: 'tarot',
  Table: p => (
    <TarotTable
      t={p.view}
      table={p.c.seats.map(s => s.id)}
      me={p.seat}
      host={p.host}
      who={p.who}
      late={p.late}
      seats={p.join()}
      showLast={p.showLast}
      wonView={p.wonView}
      showTricks={p.c.tricksVisible}
      act={p.act}
    />
  ),
  Rules: TarotRules,
  steps: TAROT_STEPS,
  round: 'la donne',
  next: 'donne',
  help: "À 4 : le preneur contre les trois autres ; à 5, il appelle un Roi. Enchères (Prise, Garde, Garde sans, Garde contre), chien et écart, 21 atouts et l'Excuse ; les points du preneur dépendent de ses bouts.",
  players: {
    note: n => (n === 5 ? ' (le preneur appelle un Roi)' : ''),
    short: n => (n === 5 ? ' · Roi appelé' : ''),
  },
  settings: TAROT_SETTINGS,
  pick: 'Le preneur contre les autres · à 4, ou à 5 avec un Roi appelé',
  command: { code: 'tarot', names: ['tarot'], rank: 1 },
};
